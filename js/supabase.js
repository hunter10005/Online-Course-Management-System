// Supabase configuration
const SUPABASE_URL = 'https://mbcoscumriulikourpnm.supabase.co';
// ✅ Verified API Key from your copy-paste
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im1iY29zY3Vtcml1bGlrb3VycG5tIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzIxODI5MzgsImV4cCI6MjA4Nzc1ODkzOH0.rrH8RxrLtSsvA7iVfRWlx0pUys-ilfGu0He-DZnnYpA';

// Initialize Supabase client
console.log('🔄 Connecting to project:', SUPABASE_URL);
var supabase;
try {
    if (typeof window.supabase !== 'undefined') {
        supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
        window.supabaseClient = supabase;
        console.log('✅ Supabase instance active');
    }
} catch (e) {
    console.error('Connection failed:', e);
}

// Global helper for safe access
window.getSupabase = () => {
    const client = window.supabaseClient || window.supabase || supabase;
    if (!client) {
        console.error('❌ Supabase not initialized. Check your credentials.');
        return null;
    }
    return client;
};

// Check connection on load
document.addEventListener('DOMContentLoaded', async () => {
    try {
        if (!window.supabaseClient) return;

        // Verify if user is logged in
        const { data: { user }, error: authError } = await window.supabaseClient.auth.getUser();
        if (authError) {
            console.warn('Auth check skipped:', authError.message);
        }

        if (typeof updateNavbar === 'function') {
            updateNavbar(user);
        }

        console.log('⚡ Supabase link active');
    } catch (err) {
        // Silently handle startup errors to prevent breaking the UI
        console.debug('Supabase init status:', err.message);
    }
});

// Update navbar based on authentication status
async function updateNavbar(user) {
    const logoutBtn = document.getElementById('logoutBtn');

    if (logoutBtn) {
        if (user) {
            logoutBtn.style.display = 'inline-block';
            logoutBtn.addEventListener('click', async (e) => {
                e.preventDefault();
                await supabase.auth.signOut();
                window.location.href = 'index.html';
            });
        } else {
            logoutBtn.style.display = 'none';
        }
    }
}

// Get current user role
async function getUserRole() {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return null;

    const { data, error } = await supabase
        .from('users')
        .select('role_id, roles(name)')
        .eq('id', user.id)
        .single();

    if (error) {
        console.error('Error fetching user role:', error);
        return null;
    }

    return data.roles.name;
}