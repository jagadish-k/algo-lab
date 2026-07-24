package models

import (
	"time"

	"gorm.io/gorm"
)

// User model represents a registered user or administrator
type User struct {
	ID           uint           `gorm:"primaryKey" json:"id"`
	Email        string         `gorm:"uniqueIndex;not null" json:"email"`
	PasswordHash string         `json:"-"`
	Name         string         `json:"name"`
	IsAdmin      bool           `gorm:"default:false" json:"is_admin"`
	CreatedAt    time.Time      `json:"created_at"`
	UpdatedAt    time.Time      `json:"updated_at"`
	DeletedAt    gorm.DeletedAt `gorm:"index" json:"-"`
}

// Profile model tracks preparation and gamified progress
type Profile struct {
	UserID            uint      `gorm:"primaryKey;uniqueIndex" json:"user_id"`
	SolveCount        int       `gorm:"default:0" json:"solve_count"`
	AttemptCount      int       `gorm:"default:0" json:"attempt_count"`
	SystemDesignCount int       `gorm:"default:0" json:"system_design_count"`
	LearningProgress  float64   `gorm:"default:0.0" json:"learning_progress"`
	Points            int       `gorm:"default:0" json:"points"`
	Preferences       string    `gorm:"type:text;default:'{}'" json:"preferences"` // JSON string of settings
	UpdatedAt         time.Time `json:"updated_at"`
}

// Question model stores DSA problems
type Question struct {
	ID                  uint      `gorm:"primaryKey" json:"id"`
	Title               string    `gorm:"not null" json:"title"`
	Slug                string    `gorm:"uniqueIndex;not null" json:"slug"`
	Description         string    `gorm:"type:text" json:"description"`
	Difficulty          string    `gorm:"not null" json:"difficulty"` // Easy, Medium, Hard
	Category            string    `gorm:"not null" json:"category"`   // e.g. Arrays, Trees, Dynamic Programming
	IsFrontend          bool      `gorm:"default:false" json:"is_frontend"`
	StarterBoilerplates string    `gorm:"type:text" json:"starter_boilerplates"` // Multi-language JSON template mapping
	TestSuites          string    `gorm:"type:text" json:"test_suites"`          // Assertion test scripts JSON
	CreatedAt           time.Time `json:"created_at"`
	UpdatedAt           time.Time `json:"updated_at"`
}

// Submission model logs code run attempts
type Submission struct {
	ID          uint      `gorm:"primaryKey" json:"id"`
	UserID      uint      `gorm:"index" json:"user_id"`
	QuestionID  uint      `gorm:"index" json:"question_id"`
	Language    string    `json:"language"`
	Code        string    `gorm:"type:text" json:"code"`
	Status      string    `json:"status"` // Accepted, Wrong Answer, Runtime Error, Compile Error
	Metrics     string    `gorm:"type:text" json:"metrics"` // Ollama evaluation/review JSON (Big-O, Code Quality)
	TestResults string    `gorm:"type:text" json:"test_results"` // Detailed test execution outputs JSON
	CreatedAt   time.Time `json:"created_at"`
}

// SystemDesignDiagram model persists Tldraw canvas drawings
type SystemDesignDiagram struct {
	ID          uint           `gorm:"primaryKey" json:"id"`
	UserID      uint           `gorm:"index" json:"user_id"`
	Name        string         `gorm:"not null" json:"name"`
	Description string         `json:"description"`
	TemplateKey string         `json:"template_key"` // e.g. "rate_limiter", "url_shortener", "chat", "empty"
	CanvasJSON  string         `gorm:"type:text" json:"canvas_json"` // Raw Tldraw snapshot state
	CreatedAt   time.Time      `json:"created_at"`
	UpdatedAt   time.Time      `json:"updated_at"`
	DeletedAt   gorm.DeletedAt `gorm:"index" json:"-"`
}

// SystemDesignQuestion represents standard system design topics
type SystemDesignQuestion struct {
	ID             uint   `gorm:"primaryKey" json:"id"`
	Title          string `gorm:"not null" json:"title"`
	Slug           string `gorm:"uniqueIndex" json:"slug"`
	Description    string `gorm:"type:text" json:"description"`
	AITemplatePrompt string `gorm:"type:text" json:"ai_template_prompt"` // Prompt for initial diagram setup or reviews
	Difficulty     string `json:"difficulty"`
}

// AdminSetting stores external settings like LLM model providers, sidecar locations, and security config
type AdminSetting struct {
	Key       string    `gorm:"primaryKey" json:"key"`
	Value     string    `gorm:"type:text" json:"value"`
	UpdatedAt time.Time `json:"updated_at"`
}
