// setup-authorities.js - Quick setup script
async function setupAuthoritiesTables() {
    try {
        console.log('🚀 Setting up authorities tables...');
        
        // This would typically be done via your Supabase SQL editor
        // For now, we'll use mock data if tables don't exist
        
        const accessLogger = window.authoritiesAccessLogger;
        if (accessLogger) {
            console.log('✅ Authorities access logger ready');
            
            // Test the system
            const result = await accessLogger.getAccessLogs();
            if (result.success) {
                console.log(`✅ Access logs system working: ${result.logs.length} logs found`);
            } else {
                console.log('⚠️ Using mock data for access logs');
            }
        }
        
        return true;
    } catch (error) {
        console.error('❌ Setup failed:', error);
        return false;
    }
}

// Run setup when page loads
document.addEventListener('DOMContentLoaded', function() {
    setTimeout(setupAuthoritiesTables, 1000);
});