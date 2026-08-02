package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"testing"
)

func TestSQLiteAndAPI(t *testing.T) {
	// Use temporary SQLite database file for testing
	tmpDB := "/tmp/test_atbots_data.db"
	_ = os.Remove(tmpDB)
	defer os.Remove(tmpDB)

	os.Setenv("DB_PATH", tmpDB)

	db, err := InitDB()
	if err != nil {
		t.Fatalf("InitDB failed: %v", err)
	}
	globalDB = db

	// 1. Test Seed Data
	students, err := db.GetStudents()
	if err != nil {
		t.Fatalf("GetStudents failed: %v", err)
	}
	if len(students) != 4 {
		t.Fatalf("Expected 4 seeded students, got %d", len(students))
	}
	t.Logf("Seeded students count: %d. First: %s (code: %s)", len(students), students[0].Name, students[0].Code)

	// 2. Test GetStudents API
	req := httptest.NewRequest(http.MethodGet, "/api/students", nil)
	w := httptest.NewRecorder()
	handleGetStudents(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("GET /api/students status = %d, expected %d", w.Code, http.StatusOK)
	}

	var fetchedStudents []StudentDB
	if err := json.Unmarshal(w.Body.Bytes(), &fetchedStudents); err != nil {
		t.Fatalf("Failed to decode GET /api/students response: %v", err)
	}
	if len(fetchedStudents) != 4 {
		t.Fatalf("Expected 4 fetched students, got %d", len(fetchedStudents))
	}

	// 3. Test Verify Code API
	verifyReqBody, _ := json.Marshal(map[string]string{"code": "2847"})
	req = httptest.NewRequest(http.MethodPost, "/api/students/verify-code", bytes.NewReader(verifyReqBody))
	w = httptest.NewRecorder()
	handleVerifyCode(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("POST /api/students/verify-code status = %d, expected %d", w.Code, http.StatusOK)
	}
	var anna StudentDB
	_ = json.Unmarshal(w.Body.Bytes(), &anna)
	if anna.Name != "Anna Keller" {
		t.Fatalf("Expected 'Anna Keller', got '%s'", anna.Name)
	}

	// 4. Test Enroll Student API
	enrollReqBody, _ := json.Marshal(map[string]any{
		"name":   "Jonas Weber",
		"level":  "B2",
		"tokens": 1000,
	})
	req = httptest.NewRequest(http.MethodPost, "/api/students/enroll", bytes.NewReader(enrollReqBody))
	w = httptest.NewRecorder()
	handleEnrollStudent(w, req)
	if w.Code != http.StatusCreated {
		t.Fatalf("POST /api/students/enroll status = %d, expected %d", w.Code, http.StatusCreated)
	}
	var jonas StudentDB
	_ = json.Unmarshal(w.Body.Bytes(), &jonas)
	if jonas.Name != "Jonas Weber" || jonas.Code == "" {
		t.Fatalf("Enrolled student invalid: %+v", jonas)
	}
	t.Logf("Successfully enrolled student %s with generated code: %s", jonas.Name, jonas.Code)

	// 5. Test TopUp API
	topUpBody, _ := json.Marshal(map[string]int{"amount": 500})
	req = httptest.NewRequest(http.MethodPost, fmt.Sprintf("/api/students/%d/topup", jonas.ID), bytes.NewReader(topUpBody))
	req.SetPathValue("id", fmt.Sprintf("%d", jonas.ID))
	w = httptest.NewRecorder()
	handleTopUpStudent(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("POST /api/students/{id}/topup status = %d", w.Code)
	}
	var jonasTopUp StudentDB
	_ = json.Unmarshal(w.Body.Bytes(), &jonasTopUp)
	if jonasTopUp.Tokens != 1500 {
		t.Fatalf("Expected 1500 tokens after topup, got %d", jonasTopUp.Tokens)
	}

	// 6. Test Deduct Tokens in DB
	newBal, err := db.DeductTokens(jonas.ID, 10)
	if err != nil || newBal != 1490 {
		t.Fatalf("DeductTokens failed, newBal = %d, err = %v", newBal, err)
	}

	// 7. Test Delete Student API
	req = httptest.NewRequest(http.MethodDelete, fmt.Sprintf("/api/students/%d", jonas.ID), nil)
	req.SetPathValue("id", fmt.Sprintf("%d", jonas.ID))
	w = httptest.NewRecorder()
	handleDeleteStudent(w, req)
	if w.Code != http.StatusOK {
		t.Fatalf("DELETE /api/students/{id} status = %d", w.Code)
	}

	afterDelete, _ := db.GetStudents()
	if len(afterDelete) != 4 {
		t.Fatalf("Expected 4 students after deleting Jonas, got %d", len(afterDelete))
	}
}
