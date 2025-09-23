package utils

import (
	"regexp"
	"strings"
)

// Validation utilities used across services

// IsValidEmail validates email format
func IsValidEmail(email string) bool {
	pattern := `^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$`
	matched, _ := regexp.MatchString(pattern, email)
	return matched
}

// IsValidPhone validates phone number format (Kazakhstan)
func IsValidPhone(phone string) bool {
	// Remove all non-digit characters
	cleaned := regexp.MustCompile(`\D`).ReplaceAllString(phone, "")
	
	// Check if it's a valid Kazakhstan phone number
	// +7XXXXXXXXXX or 8XXXXXXXXXX or 7XXXXXXXXXX
	return len(cleaned) == 11 && (strings.HasPrefix(cleaned, "7") || strings.HasPrefix(cleaned, "8"))
}

// IsValidPassword validates password strength
func IsValidPassword(password string) bool {
	// At least 8 characters, contains at least one letter and one number
	if len(password) < 8 {
		return false
	}
	
	hasLetter := regexp.MustCompile(`[a-zA-Z]`).MatchString(password)
	hasNumber := regexp.MustCompile(`[0-9]`).MatchString(password)
	
	return hasLetter && hasNumber
}

// SanitizeString removes potentially dangerous characters
func SanitizeString(input string) string {
	// Remove HTML tags
	htmlRegex := regexp.MustCompile(`<[^>]*>`)
	cleaned := htmlRegex.ReplaceAllString(input, "")
	
	// Remove extra whitespace
	cleaned = strings.TrimSpace(cleaned)
	cleaned = regexp.MustCompile(`\s+`).ReplaceAllString(cleaned, " ")
	
	return cleaned
}

// IsValidUUID validates UUID format
func IsValidUUID(uuid string) bool {
	pattern := `^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$`
	matched, _ := regexp.MatchString(pattern, strings.ToLower(uuid))
	return matched
}

// IsValidDomain validates domain format
func IsValidDomain(domain string) bool {
	pattern := `^[a-zA-Z0-9]([a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?(\.[a-zA-Z0-9]([a-zA-Z0-9\-]{0,61}[a-zA-Z0-9])?)*$`
	matched, _ := regexp.MatchString(pattern, domain)
	return matched
}
