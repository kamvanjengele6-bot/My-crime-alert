// authorities-auth.js - Authentication System
class AuthoritiesAuth {
    constructor(supabase) {
        this.supabase = supabase;
    }

    async login(email, password, department) {
        try {
            console.log('🔐 Attempting login...');
            
            const { data, error } = await this.supabase.auth.signInWithPassword({
                email: email.trim(),
                password: password
            });

            if (error) {
                throw new Error(this.getAuthErrorMessage(error));
            }

            // Log successful login
            await this.logAccess(data.user, department, 'login');
            
            console.log('✅ Login successful:', data.user.email);
            return { success: true, user: data.user };

        } catch (error) {
            console.error('❌ Login failed:', error);
            return { success: false, error: error.message };
        }
    }

    async logout() {
        try {
            await this.logAccess(this.currentUser, null, 'logout');
            await this.supabase.auth.signOut();
            window.location.href = 'authorities-login.html';
        } catch (error) {
            console.error('Logout error:', error);
        }
    }

    async logAccess(user, department, action) {
        try {
            await this.supabase
                .from('authorities_access_logs')
                .insert({
                    user_id: user.id,
                    department: department,
                    action: action,
                    user_agent: navigator.userAgent,
                    timestamp: new Date().toISOString()
                });
        } catch (error) {
            console.error('Error logging access:', error);
        }
    }

    getAuthErrorMessage(error) {
        const messages = {
            'Invalid login credentials': 'Invalid email or password',
            'Email not confirmed': 'Please confirm your email address',
            'User not found': 'No account found with this email'
        };

        return messages[error.message] || error.message || 'Authentication failed';
    }

    async getClientIP() {
        try {
            const response = await fetch('https://api.ipify.org?format=json');
            const data = await response.json();
            return data.ip;
        } catch (error) {
            return 'unknown';
        }
    }
}

// Login form handler
document.addEventListener('DOMContentLoaded', function() {
    const loginForm = document.getElementById('login-form');
    
    if (loginForm) {
        loginForm.addEventListener('submit', async function(e) {
            e.preventDefault();
            
            const email = document.getElementById('login-email').value;
            const password = document.getElementById('login-password').value;
            const department = document.getElementById('login-department').value;
            
            const submitButton = loginForm.querySelector('button[type="submit"]');
            AuthoritiesUI.setLoading(submitButton, true);
            
            const auth = new AuthoritiesAuth(window.supabaseClient);
            const result = await auth.login(email, password, department);
            
            AuthoritiesUI.setLoading(submitButton, false);
            
            if (result.success) {
                AuthoritiesUI.showNotification('Login successful! Redirecting...', 'success');
                setTimeout(() => {
                    window.location.href = 'authorities.html';
                }, 1000);
            } else {
                AuthoritiesUI.showNotification(result.error, 'error');
            }
        });
    }
});