package db

import (
	"log"
	"time"

	"backend/models"
	"gorm.io/driver/postgres"
	"gorm.io/gorm"
)

var DB *gorm.DB

// InitDB initializes PostgreSQL connection and runs database migrations
func InitDB(dsn string) (*gorm.DB, error) {
	var database *gorm.DB
	var err error

	// Retry database connection 5 times to let Postgres startup fully
	for i := 0; i < 5; i++ {
		database, err = gorm.Open(postgres.Open(dsn), &gorm.Config{})
		if err == nil {
			break
		}
		log.Printf("Postgres connecting... retrying in 3 seconds: %v", err)
		time.Sleep(3 * time.Second)
	}

	if err != nil {
		return nil, err
	}

	log.Println("Database connection established.")

	// Auto-migrate tables
	err = database.AutoMigrate(
		&models.User{},
		&models.Profile{},
		&models.Question{},
		&models.Submission{},
		&models.SystemDesignDiagram{},
		&models.SystemDesignQuestion{},
		&models.AdminSetting{},
	)
	if err != nil {
		return nil, err
	}

	DB = database

	// Seed the database with default administrative settings & problem sets
	SeedData()

	return DB, nil
}

// SeedData seeds questions, settings, and designs
func SeedData() {
	var count int64
	DB.Model(&models.AdminSetting{}).Count(&count)
	if count == 0 {
		// Set default system administration parameters
		DB.Create(&models.AdminSetting{Key: "llm_provider_url", Value: "http://ollama:11434/api/generate", UpdatedAt: time.Now()})
		DB.Create(&models.AdminSetting{Key: "llm_model_name", Value: "qwen2.5-coder:7b", UpdatedAt: time.Now()})
		DB.Create(&models.AdminSetting{Key: "sidecar_service_url", Value: "http://sidecar:8081", UpdatedAt: time.Now()})
		log.Println("Admin settings seeded successfully.")
	}

	DB.Model(&models.Question{}).Count(&count)
	if count == 0 {
		questions := []models.Question{
			{
				Title:       "Custom Promise Implementation",
				Slug:        "custom-promise",
				Description: "Implement a complete, compliant custom Promise class `MyPromise` from scratch in TypeScript/JavaScript. It should support: \n1. Initial state setting (`pending`, `fulfilled`, `rejected`).\n2. Chaining via `.then(onFulfilled, onRejected)`.\n3. Dynamic resolve/reject handlers.\n4. `.catch(onRejected)` for error catching.\n5. Static helper `MyPromise.resolve(val)` and `MyPromise.reject(reason)`.",
				Difficulty:  "Hard",
				Category:    "Promises & Async",
				IsFrontend:  true,
				StarterBoilerplates: `{
					"javascript": "class MyPromise {\n  constructor(executor) {\n    // Write your code here\n  }\n  \n  then(onFulfilled, onRejected) {\n    // Write your code here\n  }\n  \n  catch(onRejected) {\n    // Write your code here\n  }\n  \n  static resolve(val) {\n    // Write your code here\n  }\n  \n  static reject(reason) {\n    // Write your code here\n  }\n}",
					"typescript": "type Executor<T> = (resolve: (value: T) => void, reject: (reason: any) => void) => void;\n\nclass MyPromise<T> {\n  constructor(executor: Executor<T>) {\n    // Write your code here\n  }\n  \n  then<TResult1 = T, TResult2 = never>(\n    onFulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | null,\n    onRejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | null\n  ): MyPromise<TResult1 | TResult2> {\n    // Write your code here\n    return new MyPromise((res, rej) => {});\n  }\n  \n  catch<TResult = never>(\n    onRejected?: ((reason: any) => TResult | PromiseLike<TResult>) | null\n  ): MyPromise<T | TResult> {\n    // Write your code here\n    return new MyPromise((res, rej) => {});\n  }\n  \n  static resolve<U>(value: T): MyPromise<U> {\n    // Write your code here\n    return new MyPromise((res, rej) => {});\n  }\n  \n  static reject(reason: any): MyPromise<never> {\n    // Write your code here\n    return new MyPromise((res, rej) => {});\n  }\n}"
				}`,
				TestSuites: `[
					{"name": "should initialize successfully", "input": "", "expected": "fulfilled"},
					{"name": "should call then async", "input": "", "expected": "passed"}
				]`,
			},
			{
				Title:       "Advanced Debounce with Leading & Trailing Options",
				Slug:        "debounce-leading-trailing",
				Description: "Write a high-performance, fully typed debounce function `debounce(func, wait, options)` in JavaScript or TypeScript. It must support: \n1. Options object: `{ leading: boolean, trailing: boolean }`.\n2. In leading-edge mode, function executes immediately upon trigger and suppresses execution for the remaining window. \n3. In trailing-edge mode (default), function executes after the cooldown has elapsed.\n4. Support cancelling via a `.cancel()` method attached to the debounced function, along with `.flush()` to invoke immediately.",
				Difficulty:  "Medium",
				Category:    "Event Optimization",
				IsFrontend:  true,
				StarterBoilerplates: `{
					"javascript": "function debounce(func, wait, options = {}) {\n  // Write your code here\n}",
					"typescript": "interface DebounceOptions {\n  leading?: boolean;\n  trailing?: boolean;\n}\n\nfunction debounce<T extends (...args: any[]) => any>(\n  func: T,\n  wait: number,\n  options: DebounceOptions = {}\n): ((...args: Parameters<T>) => void) & { cancel: () => void; flush: () => void } {\n  // Write your code here\n}"
				}`,
				TestSuites: `[
					{"name": "cooldown delay execution", "input": "", "expected": "cooldown success"}
				]`,
			},
			{
				Title:       "Deep Clone supporting Circular References",
				Slug:        "deep-clone",
				Description: "Write an exhaustive custom deep cloning utility function `deepClone(obj)` in TypeScript. It must perfectly clone objects, arrays, deep nested structures, Map, Set, Date, and RegExp. Additionally, it must handle circular references correctly using dynamic cycle detection (e.g. tracking mapped nodes) without causing infinite recursion or stack overflows.",
				Difficulty:  "Medium",
				Category:    "Data Structures",
				IsFrontend:  true,
				StarterBoilerplates: `{
					"javascript": "function deepClone(obj, cache = new WeakMap()) {\n  // Write your code here\n}",
					"typescript": "function deepClone<T>(obj: T, cache = new WeakMap()): T {\n  // Write your code here\n  return obj;\n}"
				}`,
				TestSuites: `[]`,
			},
			{
				Title:       "Virtual DOM Renderer (h and render)",
				Slug:        "vdom-renderer",
				Description: "Implement a lightweight Virtual DOM parsing and rendering framework: \n1. A helper function `h(tag, props, ...children)` that builds a VNode object of format `{ tag, props, children }`.\n2. A function `render(vnode, container)` that translates the logical VNode into real HTML DOM nodes and appends it to the container element, properly applying classNames, styles, and event listeners.",
				Difficulty:  "Medium",
				Category:    "Virtual DOM",
				IsFrontend:  true,
				StarterBoilerplates: `{
					"javascript": "function h(tag, props, ...children) {\n  // Write your code here\n}\n\nfunction render(vnode, container) {\n  // Write your code here\n}",
					"typescript": "interface VNode {\n  tag: string;\n  props: Record<string, any> | null;\n  children: Array<VNode | string>;\n}\n\nfunction h(tag: string, props: Record<string, any> | null, ...children: Array<VNode | string>): VNode {\n  // Write your code here\n}\n\nfunction render(vnode: VNode | string, container: HTMLElement): void {\n  // Write your code here\n}"
				}`,
				TestSuites: `[]`,
			},
			{
				Title:       "Longest Common Subsequence",
				Slug:        "longest-common-subsequence",
				Description: "Given two strings `text1` and `text2`, return the length of their longest common subsequence. A subsequence of a string is a new string generated from the original string with some characters (can be none) deleted without changing the relative order of the remaining characters. (eg, 'ace' is a subsequence of 'abcde' while 'aec' is not). A common subsequence of two strings is a subsequence that is common to both strings. Return 0 if there is no common subsequence.",
				Difficulty:  "Medium",
				Category:    "Dynamic Programming",
				IsFrontend:  false,
				StarterBoilerplates: `{
					"javascript": "function longestCommonSubsequence(text1, text2) {\n  // Write your code here\n}",
					"typescript": "function longestCommonSubsequence(text1: string, text2: string): number {\n  // Write your code here\n  return 0;\n}"
				}`,
				TestSuites: `[]`,
			},
		}

		for _, q := range questions {
			DB.Create(&q)
		}
		log.Println("Problem bank seeded successfully with frontend questions.")
	}

	DB.Model(&models.SystemDesignQuestion{}).Count(&count)
	if count == 0 {
		sysDesignQuestions := []models.SystemDesignQuestion{
			{
				Title:       "Scalable Rate Limiter",
				Slug:        "rate-limiter",
				Description: "Design an enterprise-grade distributed rate limiter that handles millions of requests per second. Explain algorithms like Token Bucket, Leaking Bucket, and Sliding Window Log. Illustrate Redis caching layers, fallback mechanics, and fallback policies.",
				Difficulty:  "Medium",
				AITemplatePrompt: "Generate system architecture specifications for a high-performance Token Bucket Rate Limiter using Redis Cluster and Nginx Sidecar.",
			},
			{
				Title:       "High-Performance URL Shortener",
				Slug:        "url-shortener",
				Description: "Design a scalable URL shortening service (like Bit.ly). Explain base-62 encoding, unique ID generation clusters (Snowflake), database sharding key schemes, and aggressive caching of hot short-links.",
				Difficulty:  "Easy",
				AITemplatePrompt: "Generate a full architectural overview of a URL Shortening Service with distributed snowflake ID generation and base-62 encoding logic.",
			},
			{
				Title:       "Real-Time Chat & Instant Messenger",
				Slug:        "realtime-chat",
				Description: "Design a real-time messaging platform like Slack or WhatsApp supporting group chats, message statuses (sent, delivered, read), offline messaging, media attachments, and cross-device sync. Explain WebSocket connections, presence servers, and message queue layouts.",
				Difficulty:  "Hard",
				AITemplatePrompt: "Generate WebSocket state orchestration and Kafka messaging flow specifications for WhatsApp scale distributed messaging.",
			},
		}

		for _, q := range sysDesignQuestions {
			DB.Create(&q)
		}
		log.Println("System Design topics seeded successfully.")
	}
}
