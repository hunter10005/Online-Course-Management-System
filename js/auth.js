// Using global window.getSupabase()

// Optimized FAST Registration
if (document.getElementById('registerForm')) {
    document.getElementById('registerForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const submitBtn = e.target.querySelector('button[type="submit"]');
        submitBtn.disabled = true;
        submitBtn.textContent = '🚀 Creating Account...';

        const fullName = document.getElementById('fullName').value.trim();
        const email = document.getElementById('email').value.trim();
        const password = document.getElementById('password').value;
        const confirmPassword = document.getElementById('confirmPassword').value;
        const role = document.getElementById('role').value;

        hideMessages();

        if (password !== confirmPassword) {
            showError('Passwords do not match');
            submitBtn.disabled = false;
            submitBtn.textContent = 'Create Account';
            return;
        }

        try {
            const client = getSupabase();

            // ONE request: The DB Trigger handles profile creation automatically
            const { data: authData, error: authError } = await client.auth.signUp({
                email: email,
                password: password,
                options: {
                    data: {
                        full_name: fullName,
                        role: role
                    }
                }
            });

            if (authError) throw authError;

            showSuccess('Account created successfully! Redirecting to login...');
            setTimeout(() => {
                window.location.href = 'login.html';
            }, 1500);

        } catch (error) {
            showError(error.message || 'An unexpected error occurred');
            submitBtn.disabled = false;
            submitBtn.textContent = 'Create Account';
        }
    });
}

// Optimized FAST Login
if (document.getElementById('loginForm')) {
    document.getElementById('loginForm').addEventListener('submit', async (e) => {
        e.preventDefault();
        const submitBtn = e.target.querySelector('button[type="submit"]');
        submitBtn.disabled = true;
        submitBtn.textContent = '⚡ Signing in...';

        const email = document.getElementById('email').value.trim();
        const password = document.getElementById('password').value;

        hideMessages();

        try {
            const client = getSupabase();
            const { data, error } = await client.auth.signInWithPassword({
                email: email,
                password: password
            });

            if (error) throw error;

            // Fetch role via join (Fast)
            const { data: userData } = await client
                .from('users')
                .select('roles(name)')
                .eq('id', data.user.id)
                .single();

            const role = userData?.roles?.name || 'student';

            showSuccess('Login successful! Welcome back.');
            setTimeout(() => {
                window.location.href = (role === 'admin' || role === 'instructor') ? 'admin.html' : 'dashboard.html';
            }, 800);

        } catch (error) {
            showError(error.message || 'Invalid login credentials');
            submitBtn.disabled = false;
            submitBtn.textContent = 'Sign In';
        }
    });
}

function showError(message) {
    const errorDiv = document.getElementById('errorMessage');
    if (errorDiv) {
        errorDiv.textContent = message;
        errorDiv.style.display = 'block';
    }
}

function showSuccess(message) {
    const successDiv = document.getElementById('successMessage');
    if (successDiv) {
        successDiv.textContent = message;
        successDiv.style.display = 'block';
    }
}

function hideMessages() {
    const err = document.getElementById('errorMessage');
    const succ = document.getElementById('successMessage');
    if (err) err.style.display = 'none';
    if (succ) succ.style.display = 'none';
}