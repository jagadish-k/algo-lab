package main

import (
	"log"
	"os"

	"backend/db"
	"backend/handlers"
	"backend/middleware"
	"github.com/gin-contrib/cors"
	"github.com/gin-gonic/gin"
)

func main() {
	log.Println("Starting DSA Prep Lab Go Core Service...")

	// Fetch Database DSN configuration
	dsn := os.Getenv("DATABASE_URL")
	if dsn == "" {
		dsn = "host=db user=postgres password=postgres dbname=algolab port=5432 sslmode=disable TimeZone=UTC"
	}

	// Initialize Database connection, run migrations, and seed problem collections
	_, err := db.InitDB(dsn)
	if err != nil {
		log.Fatalf("Critical error initializing database: %v", err)
	}

	// Setup HTTP Server Routing Engine
	r := gin.Default()

	// Configure Cross-Origin Resource Sharing (CORS)
	r.Use(cors.New(cors.Config{
		AllowOrigins:     []string{"*"},
		AllowMethods:     []string{"GET", "POST", "PUT", "DELETE", "OPTIONS"},
		AllowHeaders:     []string{"Origin", "Content-Type", "Content-Length", "Accept-Encoding", "X-CSRF-Token", "Authorization"},
		ExposeHeaders:    []string{"Content-Length"},
		AllowCredentials: true,
	}))

	// API REST Routing Layout
	api := r.Group("/api")
	{
		// Authentication & Registration Router
		auth := api.Group("/auth")
		{
			auth.POST("/guest", handlers.GuestLogin)
			auth.POST("/google", handlers.GoogleLogin)
		}

		// Interactive Dynamic Programming Path visualizer (Accessible without JWT for quick reference)
		api.GET("/dp/lcs", handlers.GetLCSVisualizerSteps)

		// Authenticated Routes (Requires JWT Authentication)
		authorized := api.Group("")
		authorized.Use(middleware.AuthRequired())
		{
			// User Account Analytics
			authorized.GET("/profile", handlers.GetProfile)
			authorized.PUT("/preferences", handlers.UpdatePreferences)

			// DSA Problem Playground Router
			authorized.GET("/questions", handlers.GetQuestions)
			authorized.GET("/questions/:id_or_slug", handlers.GetQuestion)
			authorized.POST("/questions/:id/submit", handlers.SubmitCode)
			authorized.POST("/questions/:id/hints", handlers.GetHints)
			authorized.POST("/questions/:id/analyze", handlers.AnalyzeCodeWithLLM)

			// System Design Playgrounds
			authorized.GET("/system-design/questions", handlers.GetSystemDesignQuestions)
			authorized.GET("/system-design/diagrams", handlers.GetDiagrams)
			authorized.GET("/system-design/diagrams/:id", handlers.GetDiagram)
			authorized.POST("/system-design/diagrams", handlers.SaveDiagram)
			authorized.DELETE("/system-design/diagrams/:id", handlers.DeleteDiagram)

			// Administrative Setting Config (Admin Required)
			admin := authorized.Group("/admin")
			admin.Use(middleware.AdminRequired())
			{
				admin.GET("/settings", handlers.GetSettings)
				admin.PUT("/settings", handlers.UpdateSettings)
			}
		}
	}

	// Fetch port or default to 8080
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	log.Printf("Listening and serving HTTP on port %s", port)
	if err := r.Run(":" + port); err != nil {
		log.Fatalf("Server startup failed: %v", err)
	}
}
