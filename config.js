// config.js - REAL DATABASE VERSION
const SUPABASE_URL = 'https://sfszecfcmvengkzwxrhq.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNmc3plY2ZjbXZlbmdrend4cmhxIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjAwMjQzMDUsImV4cCI6MjA3NTYwMDMwNX0.lW0KLdOhwqSNHXPIBwBYJTzN19tq3osZEvCwdxKFqvY';

// Initialize REAL Supabase client
let supabase;

try {
    if (typeof window.supabase !== 'undefined') {
        supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        console.log('✅ REAL Supabase client initialized');
        
        // Test the connection
        supabase.from('crime_categories').select('count').then(({ data, error }) => {
            if (error) {
                console.error('❌ Database connection failed:', error);
            } else {
                console.log('✅ Database connection successful');
            }
        });
    } else {
        throw new Error('Supabase SDK not loaded');
    }
} catch (error) {
    console.error('❌ Failed to initialize Supabase:', error);
    // Don't fallback to mock - throw error instead
    throw new Error('Database connection required');
}

// Application Configuration
const APP_CONFIG = {
     map: {
        defaultCenter: [-26.2041, 28.0473], // Johannesburg coordinates
        defaultZoom: 12,
        maxZoom: 18,
        minZoom: 10,
        tileLayer: 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',
        attribution: '© OpenStreetMap contributors'
    },
    recording: {
        maxDuration: 300000, // 5 minutes
        mimeType: 'audio/webm'
    },
    features: {
        enableRecording: true,
        enableOffline: true,
        enableNotifications: true
    }
};


// Make globally available
window.supabaseClient = supabase;
window.APP_CONFIG = APP_CONFIG;

console.log('✅ SafeCommunity configuration loaded with REAL database');