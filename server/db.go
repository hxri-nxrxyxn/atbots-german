package main

import (
	"database/sql"
	"fmt"
	"log"
	"math/rand"
	"os"
	"path/filepath"
	"strings"
	"time"

	_ "modernc.org/sqlite"
)

type StudentDB struct {
	ID        int       `json:"id"`
	Name      string    `json:"name"`
	Code      string    `json:"code"`
	Tokens    int       `json:"tokens"`
	Level     string    `json:"level"`
	CreatedAt time.Time `json:"created_at"`
}

type DB struct {
	conn *sql.DB
}

func InitDB() (*DB, error) {
	dbPath := os.Getenv("DB_PATH")
	if dbPath == "" {
		dbPath = "data.db"
	}

	// Ensure directory exists if path contains directories
	if dir := filepath.Dir(dbPath); dir != "." && dir != "" {
		_ = os.MkdirAll(dir, 0755)
	}

	conn, err := sql.Open("sqlite", dbPath)
	if err != nil {
		return nil, fmt.Errorf("failed to open sqlite db at %s: %w", dbPath, err)
	}

	// Enable WAL mode for concurrency
	if _, err := conn.Exec("PRAGMA journal_mode=WAL; PRAGMA foreign_keys=ON;"); err != nil {
		log.Printf("warning: pragma WAL set failed: %v", err)
	}

	db := &DB{conn: conn}
	if err := db.migrate(); err != nil {
		return nil, err
	}

	if err := db.seed(); err != nil {
		return nil, err
	}

	return db, nil
}

func (db *DB) migrate() error {
	schema := `
	CREATE TABLE IF NOT EXISTS students (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		name TEXT NOT NULL,
		code TEXT NOT NULL UNIQUE,
		tokens INTEGER NOT NULL DEFAULT 1000,
		level TEXT NOT NULL DEFAULT 'A1',
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP
	);

	CREATE TABLE IF NOT EXISTS teachers (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		username TEXT NOT NULL UNIQUE,
		password_hash TEXT NOT NULL,
		created_at DATETIME DEFAULT CURRENT_TIMESTAMP
	);
	`
	_, err := db.conn.Exec(schema)
	if err != nil {
		return fmt.Errorf("failed to execute migration schema: %w", err)
	}
	return nil
}

func (db *DB) seed() error {
	var count int
	err := db.conn.QueryRow("SELECT COUNT(*) FROM students").Scan(&count)
	if err != nil {
		return err
	}

	if count == 0 {
		log.Println("Seeding initial student records into SQLite...")
		initialStudents := []struct {
			name   string
			code   string
			tokens int
			level  string
		}{
			{"Anna Keller", "2847", 1000, "A1"},
			{"Lukas Meyer", "6190", 1000, "A2"},
			{"Emil Schneider", "1034", 1000, "B1"},
			{"Mia Hoffmann", "7752", 1000, "B2"},
		}

		stmt, err := db.conn.Prepare("INSERT INTO students (name, code, tokens, level) VALUES (?, ?, ?, ?)")
		if err != nil {
			return err
		}
		defer stmt.Close()

		for _, s := range initialStudents {
			if _, err := stmt.Exec(s.name, s.code, s.tokens, s.level); err != nil {
				log.Printf("error seeding student %s: %v", s.name, err)
			}
		}
	}

	return nil
}

func (db *DB) GetStudents() ([]StudentDB, error) {
	rows, err := db.conn.Query("SELECT id, name, code, tokens, level, created_at FROM students ORDER BY id ASC")
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	students := make([]StudentDB, 0)
	for rows.Next() {
		var s StudentDB
		var createdAt string
		if err := rows.Scan(&s.ID, &s.Name, &s.Code, &s.Tokens, &s.Level, &createdAt); err != nil {
			return nil, err
		}
		s.CreatedAt, _ = time.Parse("2006-01-02 15:04:05", createdAt)
		students = append(students, s)
	}
	return students, nil
}

func (db *DB) GetStudentByID(id int) (*StudentDB, error) {
	var s StudentDB
	var createdAt string
	err := db.conn.QueryRow("SELECT id, name, code, tokens, level, created_at FROM students WHERE id = ?", id).
		Scan(&s.ID, &s.Name, &s.Code, &s.Tokens, &s.Level, &createdAt)
	if err != nil {
		if err == sql.ErrNoRows {
			return nil, nil
		}
		return nil, err
	}
	s.CreatedAt, _ = time.Parse("2006-01-02 15:04:05", createdAt)
	return &s, nil
}

func (db *DB) GetStudentByCode(code string) (*StudentDB, error) {
	code = strings.TrimSpace(code)
	var s StudentDB
	var createdAt string
	err := db.conn.QueryRow("SELECT id, name, code, tokens, level, created_at FROM students WHERE code = ?", code).
		Scan(&s.ID, &s.Name, &s.Code, &s.Tokens, &s.Level, &createdAt)
	if err != nil {
		if err == sql.ErrNoRows {
			return nil, nil
		}
		return nil, err
	}
	s.CreatedAt, _ = time.Parse("2006-01-02 15:04:05", createdAt)
	return &s, nil
}

func (db *DB) EnrollStudent(name, level string, tokens int) (*StudentDB, error) {
	name = strings.TrimSpace(name)
	level = strings.ToUpper(strings.TrimSpace(level))
	if tokens <= 0 {
		tokens = 1000
	}

	code, err := db.generateUniqueCode()
	if err != nil {
		return nil, err
	}

	res, err := db.conn.Exec("INSERT INTO students (name, code, tokens, level) VALUES (?, ?, ?, ?)", name, code, tokens, level)
	if err != nil {
		return nil, err
	}

	id, err := res.LastInsertId()
	if err != nil {
		return nil, err
	}

	return db.GetStudentByID(int(id))
}

func (db *DB) TopUpStudent(id int, amount int) (*StudentDB, error) {
	if amount <= 0 {
		amount = 500
	}
	_, err := db.conn.Exec("UPDATE students SET tokens = tokens + ? WHERE id = ?", amount, id)
	if err != nil {
		return nil, err
	}
	return db.GetStudentByID(id)
}

func (db *DB) DeductTokens(id int, amount int) (int, error) {
	var currentTokens int
	err := db.conn.QueryRow("SELECT tokens FROM students WHERE id = ?", id).Scan(&currentTokens)
	if err != nil {
		return 0, err
	}

	newTokens := currentTokens - amount
	if newTokens < 0 {
		newTokens = 0
	}

	_, err = db.conn.Exec("UPDATE students SET tokens = ? WHERE id = ?", newTokens, id)
	if err != nil {
		return currentTokens, err
	}
	return newTokens, nil
}

func (db *DB) DeleteStudent(id int) error {
	_, err := db.conn.Exec("DELETE FROM students WHERE id = ?", id)
	return err
}

func (db *DB) generateUniqueCode() (string, error) {
	r := rand.New(rand.NewSource(time.Now().UnixNano()))
	for attempts := 0; attempts < 1000; attempts++ {
		code := fmt.Sprintf("%04d", r.Intn(10000))
		var exists bool
		err := db.conn.QueryRow("SELECT EXISTS(SELECT 1 FROM students WHERE code = ?)", code).Scan(&exists)
		if err != nil {
			return "", err
		}
		if !exists {
			return code, nil
		}
	}
	return "", fmt.Errorf("failed to generate unique code")
}
