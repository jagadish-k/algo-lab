package handlers

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestGetLCSVisualizerSteps(t *testing.T) {
	// Set Gin to test mode
	gin.SetMode(gin.TestMode)

	r := gin.Default()
	r.GET("/api/dp/lcs", GetLCSVisualizerSteps)

	// Create test request
	req, err := http.NewRequest("GET", "/api/dp/lcs?text1=ABC&text2=AC", nil)
	if err != nil {
		t.Fatal(err)
	}

	w := httptest.NewRecorder()
	r.ServeHTTP(w, req)

	if w.Code != http.StatusOK {
		t.Fatalf("Expected status code 200, got %d", w.Code)
	}

	// Parse response
	var response map[string]interface{}
	if err := json.Unmarshal(w.Body.Bytes(), &response); err != nil {
		t.Fatalf("Failed to parse response body JSON: %v", err)
	}

	steps, exists := response["steps"]
	if !exists {
		t.Fatal("Expected steps to exist in response payload")
	}

	stepsSlice, ok := steps.([]interface{})
	if !ok {
		t.Fatal("Expected steps to be a slice")
	}

	if len(stepsSlice) == 0 {
		t.Fatal("Expected steps slice to contain evaluation records")
	}

	t.Logf("Successfully verified %d LCS dynamic programming steps", len(stepsSlice))
}
