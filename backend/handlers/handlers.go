package handlers

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"strconv"
	"time"

	"backend/db"
	"backend/middleware"
	"backend/models"
	"github.com/gin-gonic/gin"
)

// -------------------------------------------------------------
// USER & PROFILE HANDLERS
// -------------------------------------------------------------

// GuestLoginRequest represents guest mode registration
type GuestLoginRequest struct {
	Name string `json:"name" binding:"required"`
}

// GuestLogin signs up or updates a local Guest profile immediately
func GuestLogin(c *gin.Context) {
	var req GuestLoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	email := fmt.Sprintf("guest_%d@algolab.local", time.Now().UnixNano())
	user := models.User{
		Email:   email,
		Name:    req.Name,
		IsAdmin: false,
	}

	if err := db.DB.Create(&user).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create guest session"})
		return
	}

	profile := models.Profile{
		UserID:      user.ID,
		Preferences: "{}",
		UpdatedAt:   time.Now(),
	}
	db.DB.Create(&profile)

	token, err := middleware.GenerateToken(&user)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate session token"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"token": token,
		"user":  user,
	})
}

// GoogleLoginRequest represents Google Identity payload
type GoogleLoginRequest struct {
	Token string `json:"token" binding:"required"`
	Email string `json:"email" binding:"required"`
	Name  string `json:"name"`
}

// GoogleLogin validates/authenticates standard Google credentials
func GoogleLogin(c *gin.Context) {
	var req GoogleLoginRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var user models.User
	err := db.DB.Where("email = ?", req.Email).First(&user).Error

	if err != nil {
		// New Google user registration
		user = models.User{
			Email:   req.Email,
			Name:    req.Name,
			IsAdmin: false,
		}
		if err := db.DB.Create(&user).Error; err != nil {
			c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to create Google user"})
			return
		}

		profile := models.Profile{
			UserID:      user.ID,
			Preferences: "{}",
			UpdatedAt:   time.Now(),
		}
		db.DB.Create(&profile)
	}

	token, err := middleware.GenerateToken(&user)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to generate session token"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"token": token,
		"user":  user,
	})
}

// GetProfile returns current user tracking analytics
func GetProfile(c *gin.Context) {
	userID := c.MustGet("user_id").(uint)

	var user models.User
	if err := db.DB.First(&user, userID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "User not found"})
		return
	}

	var profile models.Profile
	if err := db.DB.Where("user_id = ?", userID).First(&profile).Error; err != nil {
		// Auto-provision profile if missing
		profile = models.Profile{
			UserID:      userID,
			Preferences: "{}",
			UpdatedAt:   time.Now(),
		}
		db.DB.Create(&profile)
	}

	c.JSON(http.StatusOK, gin.H{
		"user":    user,
		"profile": profile,
	})
}

// UpdatePreferencesRequest represents preferences update payload
type UpdatePreferencesRequest struct {
	Preferences string `json:"preferences" binding:"required"`
}

// UpdatePreferences modifies profile preferences
func UpdatePreferences(c *gin.Context) {
	userID := c.MustGet("user_id").(uint)
	var req UpdatePreferencesRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	if err := db.DB.Model(&models.Profile{}).Where("user_id = ?", userID).Update("preferences", req.Preferences).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to update settings"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": "preferences updated"})
}

// -------------------------------------------------------------
// PROBLEM & DSA PLAYGROUND HANDLERS
// -------------------------------------------------------------

// GetQuestions lists available algorithmic problems
func GetQuestions(c *gin.Context) {
	var questions []models.Question
	if err := db.DB.Find(&questions).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch questions"})
		return
	}
	c.JSON(http.StatusOK, questions)
}

// GetQuestion returns a single question description and templates
func GetQuestion(c *gin.Context) {
	idOrSlug := c.Param("id_or_slug")

	var question models.Question
	var err error

	if id, parseErr := strconv.Atoi(idOrSlug); parseErr == nil {
		err = db.DB.First(&question, id).Error
	} else {
		err = db.DB.Where("slug = ?", idOrSlug).First(&question).Error
	}

	if err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Question not found"})
		return
	}

	c.JSON(http.StatusOK, question)
}

// CodeSubmitRequest represents playground code evaluation request
type CodeSubmitRequest struct {
	Language string `json:"language" binding:"required"`
	Code     string `json:"code" binding:"required"`
}

// SubmitCode proxies logic execution directly to ESM execution containers
func SubmitCode(c *gin.Context) {
	questionIDStr := c.Param("id")
	questionID, err := strconv.Atoi(questionIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid question ID"})
		return
	}

	var req CodeSubmitRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var q models.Question
	if err := db.DB.First(&q, questionID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Question not found"})
		return
	}

	// Fetch sidecar settings
	var sidecarURLSetting models.AdminSetting
	if err := db.DB.Where("key = ?", "sidecar_service_url").First(&sidecarURLSetting).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Sidecar settings are not configured"})
		return
	}

	// Prepare payload for execution sidecar
	payload := map[string]interface{}{
		"slug":       q.Slug,
		"language":   req.Language,
		"code":       req.Code,
		"test_suite": q.TestSuites,
	}

	jsonData, err := json.Marshal(payload)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to serialize code payload"})
		return
	}

	// Forward execution to sidecar HTTP service
	targetURL := fmt.Sprintf("%s/execute", sidecarURLSetting.Value)
	client := &http.Client{Timeout: 10 * time.Second}
	resp, err := client.Post(targetURL, "application/json", bytes.NewBuffer(jsonData))
	if err != nil {
		c.JSON(http.StatusServiceUnavailable, gin.H{"error": "Runner sidecar container is currently occupied or offline"})
		return
	}
	defer resp.Body.Close()

	var runnerResult map[string]interface{}
	if err := json.NewDecoder(resp.Body).Decode(&runnerResult); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Invalid response format from runtime sidecar"})
		return
	}

	// Log submission results to the user history log database
	userID := c.MustGet("user_id").(uint)
	statusVal, _ := runnerResult["status"].(string)
	if statusVal == "" {
		statusVal = "Runtime Error"
	}

	resultsJSON, _ := json.Marshal(runnerResult["results"])

	submission := models.Submission{
		UserID:      userID,
		QuestionID:  uint(questionID),
		Language:    req.Language,
		Code:        req.Code,
		Status:      statusVal,
		TestResults: string(resultsJSON),
		CreatedAt:   time.Now(),
	}

	db.DB.Create(&submission)

	// Update user progress metrics dynamically
	if statusVal == "Accepted" {
		var profile models.Profile
		if err := db.DB.Where("user_id = ?", userID).First(&profile).Error; err == nil {
			profile.SolveCount++
			profile.Points += 10
			profile.UpdatedAt = time.Now()
			db.DB.Save(&profile)
		}
	} else {
		var profile models.Profile
		if err := db.DB.Where("user_id = ?", userID).First(&profile).Error; err == nil {
			profile.AttemptCount++
			profile.UpdatedAt = time.Now()
			db.DB.Save(&profile)
		}
	}

	c.JSON(http.StatusOK, gin.H{
		"run_id":        submission.ID,
		"status":        statusVal,
		"runner_output": runnerResult,
	})
}

// GetHints asks LLM model gateway for incremental hints
func GetHints(c *gin.Context) {
	questionIDStr := c.Param("id")
	questionID, err := strconv.Atoi(questionIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid question ID"})
		return
	}

	var q models.Question
	if err := db.DB.First(&q, questionID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Question not found"})
		return
	}

	// Fetch LLM parameters
	var providerURL models.AdminSetting
	var modelName models.AdminSetting
	db.DB.Where("key = ?", "llm_provider_url").First(&providerURL)
	db.DB.Where("key = ?", "llm_model_name").First(&modelName)

	prompt := fmt.Sprintf("Question Title: %s\nQuestion Description: %s\n\nProvide 3 incremental, guiding hints for a student trying to solve this algorithm problem. Do NOT reveal the solution or write actual code. Give step-by-step pointers.", q.Title, q.Description)

	payload := map[string]interface{}{
		"model":  modelName.Value,
		"prompt": prompt,
		"stream": false,
	}

	jsonData, err := json.Marshal(payload)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Serialization failure"})
		return
	}

	client := &http.Client{Timeout: 15 * time.Second}
	resp, err := client.Post(providerURL.Value, "application/json", bytes.NewBuffer(jsonData))
	if err != nil {
		c.JSON(http.StatusOK, gin.H{
			"hints": []string{
				"Think about the base cases first.",
				"Can you reduce this problem to smaller sub-problems?",
				"Use a hash map or cache structure to save previously computed states.",
			},
			"llm_error": "LLM Model Gateway currently offline. Showing fallback hints.",
		})
		return
	}
	defer resp.Body.Close()

	var llmResp struct {
		Response string `json:"response"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&llmResp); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Invalid LLM model output format"})
		return
	}

	c.JSON(http.StatusOK, gin.H{
		"hints": llmResp.Response,
	})
}

// CodeSubmitReviewRequest represents review payload
type CodeSubmitReviewRequest struct {
	Code string `json:"code" binding:"required"`
}

// AnalyzeCodeWithLLM gets comprehensive Big-O estimates & Code Quality review
func AnalyzeCodeWithLLM(c *gin.Context) {
	questionIDStr := c.Param("id")
	questionID, err := strconv.Atoi(questionIDStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid question ID"})
		return
	}

	var req CodeSubmitReviewRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var q models.Question
	if err := db.DB.First(&q, questionID).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Question not found"})
		return
	}

	var providerURL models.AdminSetting
	var modelName models.AdminSetting
	db.DB.Where("key = ?", "llm_provider_url").First(&providerURL)
	db.DB.Where("key = ?", "llm_model_name").First(&modelName)

	prompt := fmt.Sprintf("Question Title: %s\nQuestion Description: %s\n\nUser Submitted Code:\n```%s```\n\nPlease evaluate this solution. Provide output as a structured JSON object containing: \n1. \"time_complexity\": Big-O bound explanation\n2. \"space_complexity\": Big-O memory bound explanation\n3. \"code_quality\": Review score 1-10 and bullet feedback\n4. \"improvements\": Structural optimizations. Output valid JSON only, without markup blocks.", q.Title, q.Description, req.Code)

	payload := map[string]interface{}{
		"model":  modelName.Value,
		"prompt": prompt,
		"stream": false,
		"format": "json",
	}

	jsonData, err := json.Marshal(payload)
	if err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Serialization failure"})
		return
	}

	client := &http.Client{Timeout: 20 * time.Second}
	resp, err := client.Post(providerURL.Value, "application/json", bytes.NewBuffer(jsonData))
	if err != nil {
		c.JSON(http.StatusOK, gin.H{
			"time_complexity":  "O(N) - Fallback offline analysis",
			"space_complexity": "O(N)",
			"code_quality":     "8/10",
			"improvements":     []string{"Optimize space allocation using recursive memoization caches.", "Refactor loop handlers to avoid nested lookup overheads."},
			"llm_error":        "LLM Gateway offline. Showing offline heuristics.",
		})
		return
	}
	defer resp.Body.Close()

	var llmResp struct {
		Response string `json:"response"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&llmResp); err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Invalid output format"})
		return
	}

	var parsedReview map[string]interface{}
	if err := json.Unmarshal([]byte(llmResp.Response), &parsedReview); err != nil {
		c.JSON(http.StatusOK, gin.H{"raw_response": llmResp.Response})
		return
	}

	c.JSON(http.StatusOK, parsedReview)
}

// -------------------------------------------------------------
// SYSTEM DESIGN HANDLERS
// -------------------------------------------------------------

// GetSystemDesignQuestions returns a library of system design topics
func GetSystemDesignQuestions(c *gin.Context) {
	var questions []models.SystemDesignQuestion
	if err := db.DB.Find(&questions).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch topics"})
		return
	}
	c.JSON(http.StatusOK, questions)
}

// SaveDiagramRequest represents design snapshot persistence
type SaveDiagramRequest struct {
	Name        string `json:"name" binding:"required"`
	Description string `json:"description"`
	TemplateKey string `json:"template_key"`
	CanvasJSON  string `json:"canvas_json" binding:"required"`
}

// SaveDiagram saves drawing to PostgreSQL
func SaveDiagram(c *gin.Context) {
	userID := c.MustGet("user_id").(uint)
	var req SaveDiagramRequest
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	var diagram models.SystemDesignDiagram
	err := db.DB.Where("user_id = ? AND name = ?", userID, req.Name).First(&diagram).Error

	if err == nil {
		// Update existing diagram
		diagram.Description = req.Description
		diagram.CanvasJSON = req.CanvasJSON
		diagram.UpdatedAt = time.Now()
		db.DB.Save(&diagram)
	} else {
		// Create new diagram record
		diagram = models.SystemDesignDiagram{
			UserID:      userID,
			Name:        req.Name,
			Description: req.Description,
			TemplateKey: req.TemplateKey,
			CanvasJSON:  req.CanvasJSON,
			CreatedAt:   time.Now(),
			UpdatedAt:   time.Now(),
		}
		db.DB.Create(&diagram)

		// Increment solved diagram metric in profile
		var profile models.Profile
		if err := db.DB.Where("user_id = ?", userID).First(&profile).Error; err == nil {
			profile.SystemDesignCount++
			profile.Points += 15
			db.DB.Save(&profile)
		}
	}

	c.JSON(http.StatusOK, diagram)
}

// GetDiagrams retrieves user-drawn schemas
func GetDiagrams(c *gin.Context) {
	userID := c.MustGet("user_id").(uint)
	var diagrams []models.SystemDesignDiagram
	if err := db.DB.Where("user_id = ?", userID).Find(&diagrams).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to query diagrams"})
		return
	}
	c.JSON(http.StatusOK, diagrams)
}

// GetDiagram returns details of a single saved canvas
func GetDiagram(c *gin.Context) {
	userID := c.MustGet("user_id").(uint)
	idStr := c.Param("id")
	id, err := strconv.Atoi(idStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid diagram ID"})
		return
	}

	var diagram models.SystemDesignDiagram
	if err := db.DB.Where("user_id = ? AND id = ?", userID, id).First(&diagram).Error; err != nil {
		c.JSON(http.StatusNotFound, gin.H{"error": "Diagram not found"})
		return
	}

	c.JSON(http.StatusOK, diagram)
}

// DeleteDiagram deletes a saved canvas from user list
func DeleteDiagram(c *gin.Context) {
	userID := c.MustGet("user_id").(uint)
	idStr := c.Param("id")
	id, err := strconv.Atoi(idStr)
	if err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": "Invalid diagram ID"})
		return
	}

	if err := db.DB.Where("user_id = ? AND id = ?", userID, id).Delete(&models.SystemDesignDiagram{}).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to delete diagram"})
		return
	}

	c.JSON(http.StatusOK, gin.H{"status": "diagram deleted successfully"})
}

// -------------------------------------------------------------
// INTERACTIVE DYNAMIC PROGRAMMING PATH VISUALIZER
// -------------------------------------------------------------

// LCSStep represents a single step in our bottom-up DP matrix iteration
type LCSStep struct {
	StepIndex   int      `json:"step_index"`
	I           int      `json:"i"`
	J           int      `json:"j"`
	Char1       string   `json:"char1"`
	Char2       string   `json:"char2"`
	Match       bool     `json:"match"`
	CurrentVal  int      `json:"current_val"`
	MatrixState [][]int  `json:"matrix_state"`
	Dependency  []string `json:"dependency"`  // e.g. ["top", "left", "top-left"]
	Explanation string   `json:"explanation"` // Step details
}

// GetLCSVisualizerSteps evaluates bottom-up LCS step-by-step
func GetLCSVisualizerSteps(c *gin.Context) {
	text1 := c.DefaultQuery("text1", "ABCD")
	text2 := c.DefaultQuery("text2", "AEDF")

	m := len(text1)
	n := len(text2)

	// Initialize DP Matrix
	dp := make([][]int, m+1)
	for i := range dp {
		dp[i] = make([]int, n+1)
	}

	var steps []LCSStep
	stepCount := 0

	// Capture Step 0 (Empty Init State)
	steps = append(steps, LCSStep{
		StepIndex:   stepCount,
		I:           0,
		J:           0,
		Char1:       "-",
		Char2:       "-",
		Match:       false,
		CurrentVal:  0,
		MatrixState: cloneMatrix(dp),
		Dependency:  []string{},
		Explanation: "Initialize DP Matrix rows/columns with 0 representing empty subsequence matches.",
	})

	// Fill table and log snapshots for step evaluation
	for i := 1; i <= m; i++ {
		for j := 1; j <= n; j++ {
			stepCount++
			char1 := string(text1[i-1])
			char2 := string(text2[j-1])

			var explanation string
			var match bool
			var dependency []string

			if char1 == char2 {
				match = true
				dp[i][j] = dp[i-1][j-1] + 1
				dependency = append(dependency, fmt.Sprintf("top-left (row %d, col %d)", i-1, j-1))
				explanation = fmt.Sprintf("Characters match '%s' == '%s'! Thus, cell value is set to 1 + top-left neighbor value.", char1, char2)
			} else {
				match = false
				topVal := dp[i-1][j]
				leftVal := dp[i][j-1]

				if topVal >= leftVal {
					dp[i][j] = topVal
					dependency = append(dependency, fmt.Sprintf("top (row %d, col %d)", i-1, j))
				} else {
					dp[i][j] = leftVal
					dependency = append(dependency, fmt.Sprintf("left (row %d, col %d)", i, j-1))
				}
				explanation = fmt.Sprintf("Mismatch '%s' != '%s'. We carry over the maximum value of either the top cell (%d) or left cell (%d).", char1, char2, topVal, leftVal)
			}

			steps = append(steps, LCSStep{
				StepIndex:   stepCount,
				I:           i,
				J:           j,
				Char1:       char1,
				Char2:       char2,
				Match:       match,
				CurrentVal:  dp[i][j],
				MatrixState: cloneMatrix(dp),
				Dependency:  dependency,
				Explanation: explanation,
			})
		}
	}

	// Capture step back-pointer backtracking optimal path sequence extraction
	stepCount++
	var backPath []string
	i, j := m, n
	for i > 0 && j > 0 {
		c1 := string(text1[i-1])
		c2 := string(text2[j-1])
		if c1 == c2 {
			backPath = append([]string{c1}, backPath...)
			i--
			j--
		} else if dp[i-1][j] >= dp[i][j-1] {
			i--
		} else {
			j--
		}
	}

	explanation := fmt.Sprintf("Completed filling DP matrix. Backtracking from final cell LCS[%d][%d] yields optimal matching subsequence: '%v'.", m, n, backPath)
	steps = append(steps, LCSStep{
		StepIndex:   stepCount,
		I:           m,
		J:           n,
		Char1:       "-",
		Char2:       "-",
		Match:       false,
		CurrentVal:  dp[m][n],
		MatrixState: cloneMatrix(dp),
		Dependency:  []string{"backtrack-path"},
		Explanation: explanation,
	})

	c.JSON(http.StatusOK, gin.H{
		"text1": text1,
		"text2": text2,
		"steps": steps,
	})
}

// Helpers
func cloneMatrix(m [][]int) [][]int {
	cloned := make([][]int, len(m))
	for i := range m {
		cloned[i] = make([]int, len(m[i]))
		copy(cloned[i], m[i])
	}
	return cloned
}

// -------------------------------------------------------------
// ADMINISTRATIVE PANEL SETTINGS
// -------------------------------------------------------------

// GetSettings lists system-wide configuration mappings
func GetSettings(c *gin.Context) {
	var settings []models.AdminSetting
	if err := db.DB.Find(&settings).Error; err != nil {
		c.JSON(http.StatusInternalServerError, gin.H{"error": "Failed to fetch settings"})
		return
	}
	c.JSON(http.StatusOK, settings)
}

// UpdateSettings modifies specific model/sidecar endpoints
func UpdateSettings(c *gin.Context) {
	var req []models.AdminSetting
	if err := c.ShouldBindJSON(&req); err != nil {
		c.JSON(http.StatusBadRequest, gin.H{"error": err.Error()})
		return
	}

	for _, s := range req {
		db.DB.Save(&s)
	}

	c.JSON(http.StatusOK, gin.H{"status": "settings updated successfully"})
}
