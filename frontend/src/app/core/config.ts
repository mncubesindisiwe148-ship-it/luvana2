/**
 * Where the Spring Boot backend lives. Empty means "same website" (the backend serves the app).
 * When the app is hosted separately as a static site, /config.json holds the backend's address
 * and main.ts copies it in here before the app starts.
 */
export const config = { apiBase: '' };
