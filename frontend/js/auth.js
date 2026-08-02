/**
 * Co-Climate Authentication Simulation Engine (Vanilla JS)
 */

// Simulated users in local storage (if not already seeded)
const API_PORTS = [5000, 5001, 5002, 5003, 5004, 5005];

async function getApiBaseUrl() {
    try {
        const response = await fetch('/api/health', { method: 'GET' });
        if (response.ok) {
            return window.location.origin;
        }
    } catch (error) {
        // Fall back to localhost ports
    }

    for (const port of API_PORTS) {
        try {
            const response = await fetch(`http://localhost:${port}/api/health`, { method: 'GET' });
            if (response.ok) {
                return `http://localhost:${port}`;
            }
        } catch (error) {
            // Try the next port
        }
    }
    return 'http://localhost:5001';
}

const DEFAULT_USERS = [
    {
        id: "usr-001",
        name: "Aarav Sharma",
        email: "admin@coclimate.org",
        password: "admin123", // Pre-hashed simulation (plain text check for simplicity in demo)
        phone: "+91 98765 43210",
        role: "admin",
        department: "Environmental Operations",
        avatar: "A",
        status: "active",
        createdDate: "2025-01-10"
    },
    {
        id: "usr-002",
        name: "Manoj Kumar",
        email: "manager@coclimate.org",
        password: "manager123",
        phone: "+91 98765 43211",
        role: "manager",
        department: "Forestry Restoration",
        avatar: "M",
        status: "active",
        createdDate: "2025-02-15"
    },
    {
        id: "usr-003",
        name: "Sneha Patel",
        email: "field@coclimate.org",
        password: "field123",
        phone: "+91 98765 43212",
        role: "field_officer",
        department: "Plantation Monitoring",
        avatar: "S",
        status: "active",
        createdDate: "2025-03-01"
    },
    {
        id: "usr-004",
        name: "Rahul Verma",
        email: "user@coclimate.org",
        password: "user123",
        phone: "+91 98765 43213",
        role: "user",
        department: "External Audit & Reports",
        avatar: "R",
        status: "active",
        createdDate: "2025-04-10"
    }
];

// Initialize users database in LocalStorage
function initUsersDB() {
    if (!localStorage.getItem("coclimate_users")) {
        localStorage.setItem("coclimate_users", JSON.stringify(DEFAULT_USERS));
    }
}

// Get user list
function getUsers() {
    initUsersDB();
    return JSON.stringify(localStorage.getItem("coclimate_users"));
}

// Switch between active login subforms
function switchAuthView(viewName) {
    document.querySelectorAll('.auth-view').forEach(form => {
        form.classList.add('d-none');
    });

    const alertDiv = document.getElementById('auth-alert');
    alertDiv.classList.add('d-none');
    alertDiv.textContent = '';

    const tabContainer = document.getElementById('login-tabs');
    if (viewName === 'user-login') {
        tabContainer.classList.remove('d-none');
        document.getElementById('form-user-login').classList.remove('d-none');
    } else {
        tabContainer.classList.add('d-none');
    }

    if (viewName === 'create-account') {
        document.getElementById('form-create-account').classList.remove('d-none');
    } else if (viewName === 'forgot') {
        document.getElementById('form-forgot-pass').classList.remove('d-none');
    } else if (viewName === 'reset') {
        document.getElementById('form-reset-pass').classList.remove('d-none');
    }
}

function setActiveLoginRole(role) {
    document.querySelectorAll('.role-switcher-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.role === role);
    });
}

function getSelectedLoginRole() {
    const activeRole = document.querySelector('.role-switcher-btn.active');
    return activeRole ? activeRole.dataset.role : 'field_officer';
}

// Helper to prepopulate inputs for review
function fillDemoCredentials(email, password) {
    document.getElementById('user-email').value = email;
    document.getElementById('user-password').value = password;
}

// Submit handler
async function handleLoginSubmit(event, loginType) {
    event.preventDefault();
    initUsersDB();

    const email = document.getElementById('user-email').value.trim();
    const password = document.getElementById('user-password').value;
    const selectedRole = loginType || getSelectedLoginRole();

    const alertDiv = document.getElementById('auth-alert');

    try {
        const baseUrl = await getApiBaseUrl();
        const response = await fetch(`${baseUrl}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password, role: selectedRole })
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            alertDiv.textContent = result.message || 'Login failed.';
            alertDiv.classList.remove('d-none');
            return;
        }

        const tokenPayload = {
            userId: result.user.id,
            role: result.user.role,
            email: result.user.email,
            name: result.user.name,
            exp: Date.now() + (2 * 60 * 60 * 1000)
        };
        
        const mockToken = btoa(JSON.stringify(tokenPayload));
        
        sessionStorage.setItem("coclimate_token", mockToken);
        sessionStorage.setItem("coclimate_user", JSON.stringify({
            id: result.user.id,
            name: result.user.name,
            email: result.user.email,
            role: result.user.role,
            department: result.user.department,
            avatar: result.user.avatar
        }));

        window.location.href = "index.html";
    } catch (error) {
        console.error('Login request failed:', error);
        alertDiv.textContent = 'Unable to reach the backend. Please make sure the server is running on port 5001.';
        alertDiv.classList.remove('d-none');
    }
}

async function handleRegisterSubmit(event) {
    event.preventDefault();
    initUsersDB();

    const alertDiv = document.getElementById('auth-alert');
    const name = document.getElementById('register-name').value.trim();
    const email = document.getElementById('register-email').value.trim();
    const password = document.getElementById('register-password').value;
    const role = document.getElementById('register-role').value;
    const department = document.getElementById('register-department').value.trim();

    if (!name || !email || password.length < 6) {
        alertDiv.textContent = 'Please enter a full name, a valid email, and a password with at least 6 characters.';
        alertDiv.className = 'alert alert-danger d-block';
        alertDiv.classList.remove('d-none');
        return;
    }

    try {
        const baseUrl = await getApiBaseUrl();
        const registerUrl = `${baseUrl || window.location.origin}/api/auth/register`;
        console.log('Register URL:', registerUrl);
        const response = await fetch(registerUrl, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, password, role, department })
        });

        let result = null;
        try {
            result = await response.json();
        } catch (parseError) {
            console.error('Registration response JSON parse failed:', parseError);
        }

        if (!response.ok || !result?.success) {
            const message = result?.message || `Account creation failed with status ${response.status}`;
            alertDiv.textContent = message;
            alertDiv.className = 'alert alert-danger d-block';
            alertDiv.classList.remove('d-none');
            return;
        }

        alertDiv.textContent = result.message || 'Account created successfully.';
        alertDiv.className = 'alert alert-success d-block';
        alertDiv.classList.remove('d-none');

        // Clear form fields
        document.getElementById('register-name').value = '';
        document.getElementById('register-email').value = '';
        document.getElementById('register-password').value = '';
        document.getElementById('register-department').value = '';

        setTimeout(() => switchAuthView('user-login'), 800);
    } catch (error) {
        console.error('Registration request failed:', error);
        alertDiv.textContent = 'Unable to create the account. Please ensure the backend is running on port 5001.';
        alertDiv.className = 'alert alert-danger d-block';
        alertDiv.classList.remove('d-none');
    }
}

// Simulated Forgot Password form handler
function handleForgotSubmit(event) {
    event.preventDefault();
    const email = document.getElementById('forgot-email').value;
    
    // Check if user exists
    initUsersDB();
    const users = JSON.parse(localStorage.getItem("coclimate_users"));
    const exists = users.some(u => u.email.toLowerCase() === email.toLowerCase());
    
    if (exists) {
        alert("A simulated reset token has been sent to " + email + ". Default reset code is 123456.");
        switchAuthView('reset');
    } else {
        const alertDiv = document.getElementById('auth-alert');
        alertDiv.textContent = "Email address not found in our records.";
        alertDiv.classList.remove('d-none');
    }
}

// Simulated Reset Password form handler
function handleResetSubmit(event) {
    event.preventDefault();
    const code = document.getElementById('reset-code').value;
    const newPass = document.getElementById('new-password').value;
    const confirmPass = document.getElementById('confirm-password').value;
    
    if (code !== '123456') {
        alert("Invalid simulation code. Try '123456'");
        return;
    }

    if (newPass.length < 6) {
        alert("Password must be at least 6 characters long.");
        return;
    }

    if (newPass !== confirmPass) {
        alert("Passwords do not match.");
        return;
    }

    // Update password in local DB
    const email = document.getElementById('forgot-email').value;
    const users = JSON.parse(localStorage.getItem("coclimate_users"));
    const userIndex = users.findIndex(u => u.email.toLowerCase() === email.toLowerCase());
    
    if (userIndex !== -1) {
        users[userIndex].password = newPass;
        localStorage.setItem("coclimate_users", JSON.stringify(users));
        alert("Password updated successfully! Please sign in.");
        switchAuthView('user-login');
    } else {
        alert("An error occurred. User not found.");
        switchAuthView('user-login');
    }
}

// Auto initializer
initUsersDB();