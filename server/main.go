package main

import (
	"bufio"
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"os"
	"strconv"
	"strings"
)

type Msg struct {
	Role string `json:"role"` // "user" | "ai"
	Text string `json:"text"`
}

type ChatRequest struct {
	StudentID int    `json:"studentId"`
	Level     string `json:"level"`
	Messages  []Msg  `json:"messages"`
}

type EnrollRequest struct {
	Name   string `json:"name"`
	Level  string `json:"level"`
	Tokens int    `json:"tokens"`
}

type TopUpRequest struct {
	Amount int `json:"amount"`
}

type VerifyCodeRequest struct {
	Code string `json:"code"`
}

type AuthTeacherRequest struct {
	Username string `json:"username"`
	Password string `json:"password"`
}

var globalDB *DB

func main() {
	loadDotEnv()

	db, err := InitDB()
	if err != nil {
		log.Fatalf("Database initialization failed: %v", err)
	}
	globalDB = db

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	mux := http.NewServeMux()
	mux.HandleFunc("GET /health", handleHealth)

	// REST API for Students & Teacher
	mux.HandleFunc("GET /api/students", handleGetStudents)
	mux.HandleFunc("POST /api/students/enroll", handleEnrollStudent)
	mux.HandleFunc("POST /api/students/verify-code", handleVerifyCode)
	mux.HandleFunc("POST /api/students/{id}/topup", handleTopUpStudent)
	mux.HandleFunc("DELETE /api/students/{id}", handleDeleteStudent)
	mux.HandleFunc("POST /api/auth/teacher", handleAuthTeacher)

	// AI Chat stream
	mux.HandleFunc("POST /api/chat", handleChat)

	log.Printf("atbots server listening on :%s (SQLite initialized)", port)
	log.Fatal(http.ListenAndServe(":"+port, cors(mux)))
}

func handleHealth(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func handleGetStudents(w http.ResponseWriter, r *http.Request) {
	students, err := globalDB.GetStudents()
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, students)
}

func handleEnrollStudent(w http.ResponseWriter, r *http.Request) {
	var req EnrollRequest
	if err := json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}
	if strings.TrimSpace(req.Name) == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "name is required"})
		return
	}

	student, err := globalDB.EnrollStudent(req.Name, req.Level, req.Tokens)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, student)
}

func handleVerifyCode(w http.ResponseWriter, r *http.Request) {
	var req VerifyCodeRequest
	if err := json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	student, err := globalDB.GetStudentByCode(req.Code)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	if student == nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "student code not found"})
		return
	}
	writeJSON(w, http.StatusOK, student)
}

func handleTopUpStudent(w http.ResponseWriter, r *http.Request) {
	idStr := r.PathValue("id")
	id, err := strconv.Atoi(idStr)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid student id"})
		return
	}

	var req TopUpRequest
	_ = json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&req)
	if req.Amount <= 0 {
		req.Amount = 500
	}

	student, err := globalDB.TopUpStudent(id, req.Amount)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, student)
}

func handleDeleteStudent(w http.ResponseWriter, r *http.Request) {
	idStr := r.PathValue("id")
	id, err := strconv.Atoi(idStr)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid student id"})
		return
	}

	if err := globalDB.DeleteStudent(id); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

func handleAuthTeacher(w http.ResponseWriter, r *http.Request) {
	var req AuthTeacherRequest
	if err := json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	username := strings.TrimSpace(req.Username)
	if username == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "username required"})
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"username": username,
		"ok":       true,
	})
}

func cors(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		if origin == "http://localhost:5173" || origin == "http://127.0.0.1:5173" || origin == "" {
			w.Header().Set("Access-Control-Allow-Origin", origin)
		} else {
			w.Header().Set("Access-Control-Allow-Origin", "*")
		}
		w.Header().Set("Access-Control-Allow-Methods", "POST, GET, OPTIONS, DELETE")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func handleChat(w http.ResponseWriter, r *http.Request) {
	key := os.Getenv("GEMINI_API_KEY")
	if key == "" {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "GEMINI_API_KEY not set"})
		return
	}

	var req ChatRequest
	if err := json.NewDecoder(io.LimitReader(r.Body, 1<<20)).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "bad request"})
		return
	}

	// Verify student and check credit balance
	var student *StudentDB
	if req.StudentID > 0 {
		var err error
		student, err = globalDB.GetStudentByID(req.StudentID)
		if err != nil {
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
			return
		}
	}

	if student != nil {
		if student.Tokens < 10 {
			writeJSON(w, http.StatusPaymentRequired, map[string]string{"error": "Out of credits"})
			return
		}
		req.Level = student.Level
	}

	system, err := systemPrompt(req.Level)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	payload := map[string]any{
		"system_instruction": map[string]any{"parts": []any{map[string]any{"text": system}}},
		"contents":           geminiContents(req.Messages),
		"generationConfig": map[string]any{
			"temperature":     0.7,
			"maxOutputTokens": 300,
		},
	}
	body, err := json.Marshal(payload)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "marshal"})
		return
	}

	model := os.Getenv("GEMINI_MODEL")
	if model == "" {
		model = "gemini-3.1-flash-lite"
	}

	url := fmt.Sprintf(
		"https://generativelanguage.googleapis.com/v1beta/models/%s:streamGenerateContent?alt=sse&key=%s",
		model, key,
	)

	upReq, err := http.NewRequest(http.MethodPost, url, bytes.NewReader(body))
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	upReq.Header.Set("Content-Type", "application/json")

	resp, err := http.DefaultClient.Do(upReq)
	if err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": "upstream: " + err.Error()})
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		b, _ := io.ReadAll(io.LimitReader(resp.Body, 2048))
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": "gemini: " + resp.Status + ": " + string(b)})
		return
	}

	// Proxy Gemini's SSE to the client, forwarding only the text deltas.
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")
	flusher, ok := w.(http.Flusher)
	if !ok {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "streaming unsupported"})
		return
	}

	var hasProducedText bool
	scanner := bufio.NewScanner(resp.Body)
	scanner.Buffer(make([]byte, 0, 64*1024), 1024*1024)
	for scanner.Scan() {
		line := scanner.Text()
		if !strings.HasPrefix(line, "data:") {
			continue
		}
		data := strings.TrimSpace(strings.TrimPrefix(line, "data:"))
		if data == "" || data == "[DONE]" {
			continue
		}

		var chunk struct {
			Candidates []struct {
				Content struct {
					Parts []struct {
						Text string `json:"text"`
					} `json:"parts"`
				} `json:"content"`
			} `json:"candidates"`
		}
		if err := json.Unmarshal([]byte(data), &chunk); err != nil {
			continue
		}
		for _, c := range chunk.Candidates {
			for _, p := range c.Content.Parts {
				if p.Text != "" {
					hasProducedText = true
					fmt.Fprintf(w, "data: %s\n\n", sseEscape(p.Text))
					flusher.Flush()
				}
			}
		}
	}

	// If streaming completed successfully and produced text, deduct 10 tokens in SQLite
	if hasProducedText && req.StudentID > 0 {
		newBalance, err := globalDB.DeductTokens(req.StudentID, 10)
		if err != nil {
			log.Printf("error deducting tokens for student %d: %v", req.StudentID, err)
		} else {
			log.Printf("deducted 10 tokens from student %d. New balance: %d", req.StudentID, newBalance)
		}
	}

	fmt.Fprintf(w, "data: [DONE]\n\n")
	flusher.Flush()
}

func systemPrompt(level string) (string, error) {
	lvl := strings.ToUpper(strings.TrimSpace(level))
	switch lvl {
	case "", "A1", "A2", "B1", "B2", "C1", "C2":
	default:
		return "", fmt.Errorf("invalid level %q", level)
	}
	if lvl == "" {
		lvl = "A2"
	}

	return fmt.Sprintf(`You are a friendly, patient German language tutor at the "atbots german institute".
Always converse in German.
The student's course level is %[1]s. Adapt your vocabulary, sentence length and grammar to that level (lower levels = simpler, shorter sentences).
Keep every reply short and conversational: 1–3 sentences.
Never lecture or use lists unless the student asks.
Correct the student's mistakes only gently (a brief note is fine) and always end your reply with one natural follow-up question to keep the conversation going.`, lvl), nil
}

func geminiContents(msgs []Msg) []any {
	if len(msgs) > 20 {
		msgs = msgs[len(msgs)-20:]
	}
	out := make([]any, 0, len(msgs))
	for _, m := range msgs {
		role := "user"
		if m.Role == "ai" || m.Role == "model" {
			role = "model"
		}
		out = append(out, map[string]any{
			"role":  role,
			"parts": []any{map[string]any{"text": m.Text}},
		})
	}
	return out
}

func sseEscape(s string) string { return s }

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(v)
}

func loadDotEnv() {
	for _, name := range []string{".env", "server/.env"} {
		b, err := os.ReadFile(name)
		if err != nil {
			continue
		}
		for _, line := range strings.Split(string(b), "\n") {
			line = strings.TrimSpace(line)
			if line == "" || strings.HasPrefix(line, "#") {
				continue
			}
			key, val, ok := strings.Cut(line, "=")
			if !ok {
				continue
			}
			key = strings.TrimSpace(key)
			if key == "" || os.Getenv(key) != "" {
				continue
			}
			os.Setenv(key, strings.Trim(strings.TrimSpace(val), `"'`))
		}
		break
	}
}
