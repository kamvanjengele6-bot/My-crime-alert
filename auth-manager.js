// auth-manager.js - Authentication Management (FIXED VERSION)
class AuthManager {
    constructor() {
        this.supabase = window.supabaseClient;
        this.currentUser = null;
        this.authListener = null;
    }

    // Check authentication status
    async checkAuthStatus() {
        try {
            const { data: { session }, error } = await this.supabase.auth.getSession();
            
            if (error) {
                console.error('Auth check error:', error);
                return false;
            }

            if (session?.user) {
                this.currentUser = session.user;
                return true;
            }
            
            return false;
        } catch (error) {
            console.error('Auth status check failed:', error);
            return false;
        }
    }

    // Login user
    async login(email, password) {
        try {
            const { data, error } = await this.supabase.auth.signInWithPassword({
                email: email.trim(),
                password: password
            });

            if (error) {
                console.error('Login error:', error);
                return { 
                    success: false, 
                    error: this.getAuthErrorMessage(error) 
                };
            }

            if (data.user) {
                this.currentUser = data.user;
                return {
                    success: true,
                    user: data.user,
                    session: data.session
                };
            }

            return { success: false, error: 'Login failed' };
        } catch (error) {
            console.error('Login exception:', error);
            return { success: false, error: 'Login failed. Please try again.' };
        }
    }

    // Register new user
    async register(userData) {
        try {
            const { data, error } = await this.supabase.auth.signUp({
                email: userData.email.trim(),
                password: userData.password,
                options: {
                    data: {
                        full_name: userData.name.trim(),
                        phone: userData.phone?.trim() || '',
                        neighborhood: userData.neighborhood?.trim() || '',
                        created_at: new Date().toISOString()
                    }
                }
            });

            if (error) {
                console.error('Registration error:', error);
                return { 
                    success: false, 
                    error: this.getAuthErrorMessage(error) 
                };
            }

            return {
                success: true,
                user: data.user,
                requiresConfirmation: !data.session // Email confirmation required
            };
        } catch (error) {
            console.error('Registration exception:', error);
            return { success: false, error: 'Registration failed. Please try again.' };
        }
    }
// Add this method to your existing AuthManager class
async signOut() {
    return this.logout();
}
    // Logout user - FIXED: Added both method names for compatibility
    async logout() {
        try {
            const { error } = await this.supabase.auth.signOut();
            
            if (error) {
                console.error('Logout error:', error);
                return { success: false, error: 'Logout failed' };
            }

            this.currentUser = null;
            return { success: true };
        } catch (error) {
            console.error('Logout exception:', error);
            return { success: false, error: 'Logout failed' };
        }
    }

    // ADD THIS METHOD - alias for logout to fix the issue
    async signOut() {
        return this.logout();
    }

    // Get current user
    getCurrentUser() {
        return this.currentUser;
    }

    // Setup auth state listener
    setupAuthListener(callback) {
        // Remove existing listener
        if (this.authListener) {
            this.authListener.unsubscribe();
        }

        // Setup new listener
        this.authListener = this.supabase.auth.onAuthStateChange((event, session) => {
            console.log('Auth state changed:', event, session);
            
            if (session?.user) {
                this.currentUser = session.user;
            } else {
                this.currentUser = null;
            }
            
            if (callback) {
                callback(event, session);
            }
        });
    }

    // Get user profile
    async getUserProfile(userId) {
        try {
            const { data, error } = await this.supabase
                .from('profiles')
                .select('*')
                .eq('id', userId)
                .single();

            if (error) throw error;
            return { success: true, profile: data };
        } catch (error) {
            console.error('Error fetching user profile:', error);
            return { success: false, error: 'Failed to load user profile' };
        }
    }

    // Update user profile
    async updateProfile(profileData) {
        try {
            const user = this.getCurrentUser();
            if (!user) {
                return { success: false, error: 'User not authenticated' };
            }

            const { data, error } = await this.supabase
                .from('profiles')
                .update(profileData)
                .eq('id', user.id)
                .select()
                .single();

            if (error) throw error;
            return { success: true, profile: data };
        } catch (error) {
            console.error('Error updating profile:', error);
            return { success: false, error: 'Failed to update profile' };
        }
    }

    // Reset password
    async resetPassword(email) {
        try {
            const { error } = await this.supabase.auth.resetPasswordForEmail(email.trim());
            
            if (error) throw error;
            return { success: true };
        } catch (error) {
            console.error('Password reset error:', error);
            return { success: false, error: 'Failed to send reset email' };
        }
    }

    // Get auth error messages
    getAuthErrorMessage(error) {
        const messages = {
            'Invalid login credentials': 'Invalid email or password',
            'Email not confirmed': 'Please confirm your email address before logging in',
            'User already registered': 'An account with this email already exists',
            'Weak password': 'Password should be at least 6 characters',
            'invalid_email': 'Please enter a valid email address'
        };

        return messages[error.message] || error.message || 'Authentication failed';
    }

    // Validate email format
    isValidEmail(email) {
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return emailRegex.test(email);
    }

    // Validate password strength
    validatePassword(password) {
        if (password.length < 6) {
            return { valid: false, error: 'Password must be at least 6 characters' };
        }
        return { valid: true };
    }

    // Cleanup
    destroy() {
        if (this.authListener) {
            this.authListener.unsubscribe();
            this.authListener = null;
        }
    }
}

// Create global instance
const authManager = new AuthManager();