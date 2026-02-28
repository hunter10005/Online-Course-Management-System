// Using global window.getSupabase()

// Check admin access on page load
document.addEventListener('DOMContentLoaded', async () => {
    try {
        await checkAdminAccess();
        loadDashboardStats();
        loadRecentEnrollments();
    } catch (err) {
        console.error('Initial load failure:', err);
    }
});

// Verify user is an admin/instructor
async function checkAdminAccess() {
    const client = getSupabase();
    const { data: { user } } = await client.auth.getUser();

    if (!user) {
        window.location.href = 'admin-login.html'; // Redirect to dedicated admin login
        return;
    }

    // Get user role
    const { data: userData, error } = await client
        .from('users')
        .select('full_name, roles(name)')
        .eq('id', user.id)
        .single();

    if (error || !userData) {
        window.location.href = 'admin-login.html';
        return;
    }

    const role = userData.roles.name;

    // Only allow admin or instructor
    if (role !== 'admin' && role !== 'instructor') {
        alert('Access denied. Administrator privileges required.');
        window.location.href = 'index.html';
        return;
    }

    // Show admin name
    const adminNameEl = document.getElementById('adminName');
    if (adminNameEl) {
        adminNameEl.textContent = `👋 ${userData.full_name}`;
    }
}

// Logout handler
document.getElementById('adminLogoutBtn').addEventListener('click', async (e) => {
    e.preventDefault();
    const client = getSupabase();
    await client.auth.signOut();
    window.location.href = 'admin-login.html';
});

// =============================================
// SECTION NAVIGATION
// =============================================
function showSection(sectionName) {
    // Hide all sections
    document.querySelectorAll('.admin-section').forEach(s => s.style.display = 'none');

    // Show selected section
    document.getElementById(`section-${sectionName}`).style.display = 'block';

    // Update nav active state
    document.querySelectorAll('.admin-nav a').forEach(a => a.classList.remove('active'));
    document.querySelector(`.admin-nav a[data-section="${sectionName}"]`).classList.add('active');

    // Load data for the section
    switch (sectionName) {
        case 'dashboard':
            loadDashboardStats();
            loadRecentEnrollments();
            break;
        case 'courses':
            loadAdminCourses();
            break;
        case 'students':
            loadStudents();
            break;
        case 'enrollments':
            loadAllEnrollments();
            break;
        case 'results':
            loadAllResults();
            break;
        case 'certificates':
            loadAllCertificates();
            break;
    }
}

// =============================================
// DASHBOARD STATS
// =============================================
async function loadDashboardStats() {
    try {
        const client = getSupabase();
        // Total courses
        const { count: coursesCount } = await client
            .from('courses')
            .select('*', { count: 'exact', head: true });
        document.getElementById('totalCourses').textContent = coursesCount || 0;

        // Total students
        const { data: studentRole } = await client
            .from('roles')
            .select('id')
            .eq('name', 'student')
            .single();

        if (studentRole) {
            const { count: studentsCount } = await client
                .from('users')
                .select('*', { count: 'exact', head: true })
                .eq('role_id', studentRole.id);
            document.getElementById('totalStudents').textContent = studentsCount || 0;
        }

        // Total enrollments
        const { count: enrollmentsCount } = await client
            .from('enrollments')
            .select('*', { count: 'exact', head: true });
        document.getElementById('totalEnrollments').textContent = enrollmentsCount || 0;

        // Total certificates
        const { count: certsCount } = await client
            .from('certificates')
            .select('*', { count: 'exact', head: true });
        document.getElementById('totalCertificates').textContent = certsCount || 0;

    } catch (error) {
        console.error('Error loading stats:', error);
    }
}

// =============================================
// RECENT ENROLLMENTS (Dashboard)
// =============================================
async function loadRecentEnrollments() {
    const tbody = document.getElementById('recentEnrollments');

    try {
        const client = getSupabase();
        const { data: enrollments, error } = await client
            .from('enrollments')
            .select(`
                id,
                status,
                enrolled_at,
                users!enrollments_student_id_fkey(full_name),
                courses(title)
            `)
            .order('enrolled_at', { ascending: false })
            .limit(10);

        if (error) throw error;

        if (!enrollments || enrollments.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" class="empty-state">No enrollments yet</td></tr>';
            return;
        }

        tbody.innerHTML = enrollments.map(e => `
            <tr>
                <td>${e.users ? e.users.full_name : 'Unknown'}</td>
                <td>${e.courses ? e.courses.title : 'Unknown'}</td>
                <td><span class="badge badge-${e.status === 'completed' ? 'success' : 'info'}">${e.status}</span></td>
                <td>${e.enrolled_at ? new Date(e.enrolled_at).toLocaleDateString() : 'N/A'}</td>
            </tr>
        `).join('');

    } catch (error) {
        tbody.innerHTML = `<tr><td colspan="4">Error: ${error.message}</td></tr>`;
    }
}

// =============================================
// COURSE MANAGEMENT
// =============================================
async function loadAdminCourses() {
    const tbody = document.getElementById('coursesTable');

    try {
        const { data: courses, error } = await supabase
            .from('courses')
            .select('*')
            .order('created_at', { ascending: false });

        if (error) throw error;

        if (!courses || courses.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5">
                <div class="empty-state">
                    <div class="empty-icon">📚</div>
                    <h3>No courses yet</h3>
                    <p>Create your first course to get started</p>
                    <button class="btn btn-primary" onclick="openCourseModal()">+ Add Course</button>
                </div>
            </td></tr>`;
            return;
        }

        // Get enrollment counts for each course
        const client = getSupabase();
        const courseIds = courses.map(c => c.id);
        const { data: enrollments } = await client
            .from('enrollments')
            .select('course_id')
            .in('course_id', courseIds);

        const enrollCountMap = {};
        if (enrollments) {
            enrollments.forEach(e => {
                enrollCountMap[e.course_id] = (enrollCountMap[e.course_id] || 0) + 1;
            });
        }

        tbody.innerHTML = courses.map(course => `
            <tr>
                <td><strong>${course.title}</strong></td>
                <td>$${course.price}</td>
                <td>${course.duration_weeks} weeks</td>
                <td><span class="badge badge-info">${enrollCountMap[course.id] || 0}</span></td>
                <td class="actions">
                    <button class="btn btn-sm btn-secondary" onclick="editCourse('${course.id}')">Edit</button>
                    <button class="btn btn-sm btn-danger" onclick="deleteCourse('${course.id}')">Delete</button>
                </td>
            </tr>
        `).join('');

    } catch (error) {
        tbody.innerHTML = `<tr><td colspan="5">Error: ${error.message}</td></tr>`;
    }
}

function openCourseModal(courseData = null) {
    document.getElementById('courseId').value = courseData ? courseData.id : '';
    document.getElementById('courseTitle').value = courseData ? courseData.title : '';
    document.getElementById('courseDescription').value = courseData ? courseData.description : '';
    document.getElementById('coursePrice').value = courseData ? courseData.price : '';
    document.getElementById('courseDuration').value = courseData ? courseData.duration_weeks : '';
    document.getElementById('courseCategory').value = courseData ? (courseData.category || 'Development') : 'Development';
    document.getElementById('courseImageUrl').value = courseData ? (courseData.image_url || '') : '';

    // Preview existing image
    const previewDiv = document.getElementById('imagePreview');
    if (courseData && courseData.image_url) {
        previewDiv.innerHTML = `<img src="${courseData.image_url}" style="max-width: 100%; max-height: 150px; border-radius: 8px;">`;
    } else {
        previewDiv.innerHTML = '<span>No image selected</span>';
    }

    document.getElementById('courseImage').value = ''; // Reset file input
    document.getElementById('courseModalTitle').textContent = courseData ? 'Edit Course' : 'Add New Course';
    document.getElementById('courseModal').classList.add('active');
}

function previewImage(input) {
    const previewDiv = document.getElementById('imagePreview');
    if (input.files && input.files[0]) {
        const reader = new FileReader();
        reader.onload = function (e) {
            previewDiv.innerHTML = `<img src="${e.target.result}" style="max-width: 100%; max-height: 150px; border-radius: 8px;">`;
        };
        reader.readAsDataURL(input.files[0]);
    } else {
        previewDiv.innerHTML = '<span>No image selected</span>';
    }
}

async function editCourse(courseId) {
    const client = getSupabase();
    const { data: course, error } = await client
        .from('courses')
        .select('*')
        .eq('id', courseId)
        .single();

    if (error) {
        alert('Error loading course: ' + error.message);
        return;
    }
    openCourseModal(course);
}

async function saveCourse() {
    const courseId = document.getElementById('courseId').value;
    const title = document.getElementById('courseTitle').value.trim();
    const description = document.getElementById('courseDescription').value.trim();
    const price = parseFloat(document.getElementById('coursePrice').value);
    const duration_weeks = parseInt(document.getElementById('courseDuration').value);
    const category = document.getElementById('courseCategory').value;
    const imageFile = document.getElementById('courseImage').files[0];
    let image_url = document.getElementById('courseImageUrl').value;

    if (!title || !description || isNaN(price) || isNaN(duration_weeks)) {
        alert('Please fill all fields correctly.');
        return;
    }

    try {
        const client = getSupabase();

        // Handle image upload if a new file is selected
        if (imageFile) {
            const fileExt = imageFile.name.split('.').pop();
            const fileName = `${Math.random().toString(36).substring(2)}-${Date.now()}.${fileExt}`;
            const filePath = `course-thumbnails/${fileName}`;

            const { data: uploadData, error: uploadError } = await client.storage
                .from('course-images')
                .upload(filePath, imageFile);

            if (uploadError) throw uploadError;

            // Get public URL
            const { data: { publicUrl } } = client.storage
                .from('course-images')
                .getPublicUrl(filePath);

            image_url = publicUrl;
        }

        const coursePayload = { title, description, price, duration_weeks, image_url, category };
        if (courseId) {
            // Update existing course
            const { error } = await client
                .from('courses')
                .update(coursePayload)
                .eq('id', courseId);
            if (error) throw error;
            alert('Course updated successfully!');
        } else {
            // Insert new course
            const { error } = await client
                .from('courses')
                .insert([coursePayload]);
            if (error) throw error;
            alert('Course created successfully!');
        }

        closeModal('courseModal');
        loadAdminCourses();
        loadDashboardStats();

    } catch (error) {
        alert('Error saving course: ' + error.message);
    }
}

async function deleteCourse(courseId) {
    if (!confirm('Are you sure you want to delete this course? This action cannot be undone.')) return;

    try {
        const client = getSupabase();
        const { error } = await client
            .from('courses')
            .delete()
            .eq('id', courseId);

        if (error) throw error;
        alert('Course deleted successfully!');
        loadAdminCourses();
        loadDashboardStats();

    } catch (error) {
        alert('Error deleting course: ' + error.message);
    }
}

// =============================================
// STUDENTS LIST
// =============================================
async function loadStudents() {
    const tbody = document.getElementById('studentsTable');

    try {
        const client = getSupabase();
        const { data: users, error } = await client
            .from('users')
            .select('id, full_name, email, roles(name)')
            .order('full_name');

        if (error) throw error;

        if (!users || users.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" class="empty-state">No students registered yet</td></tr>';
            return;
        }

        // Get enrollment counts per user
        const { data: enrollments } = await client
            .from('enrollments')
            .select('student_id');

        const enrollCountMap = {};
        if (enrollments) {
            enrollments.forEach(e => {
                enrollCountMap[e.student_id] = (enrollCountMap[e.student_id] || 0) + 1;
            });
        }

        tbody.innerHTML = users.map(user => `
            <tr>
                <td><strong>${user.full_name}</strong></td>
                <td>${user.email}</td>
                <td><span class="badge badge-${user.roles.name === 'admin' ? 'danger' : user.roles.name === 'instructor' ? 'warning' : 'info'}">${user.roles.name}</span></td>
                <td>${enrollCountMap[user.id] || 0}</td>
            </tr>
        `).join('');

    } catch (error) {
        tbody.innerHTML = `<tr><td colspan="4">Error: ${error.message}</td></tr>`;
    }
}

// =============================================
// ALL ENROLLMENTS
// =============================================
async function loadAllEnrollments() {
    const tbody = document.getElementById('enrollmentsTable');

    try {
        const client = getSupabase();
        const { data: enrollments, error } = await client
            .from('enrollments')
            .select(`
                id,
                status,
                enrolled_at,
                users!enrollments_student_id_fkey(full_name),
                courses(title)
            `)
            .order('enrolled_at', { ascending: false });

        if (error) throw error;

        if (!enrollments || enrollments.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="empty-state">No enrollments yet</td></tr>';
            return;
        }

        tbody.innerHTML = enrollments.map(e => `
            <tr>
                <td>${e.users ? e.users.full_name : 'Unknown'}</td>
                <td>${e.courses ? e.courses.title : 'Unknown'}</td>
                <td><span class="badge badge-${e.status === 'completed' ? 'success' : 'info'}">${e.status}</span></td>
                <td>${e.enrolled_at ? new Date(e.enrolled_at).toLocaleDateString() : 'N/A'}</td>
                <td class="actions">
                    ${e.status !== 'completed' ?
                `<button class="btn btn-sm btn-success" onclick="markCompleted('${e.id}')">Mark Complete</button>` :
                '<span class="badge badge-success">✓ Done</span>'
            }
                </td>
            </tr>
        `).join('');

    } catch (error) {
        tbody.innerHTML = `<tr><td colspan="5">Error: ${error.message}</td></tr>`;
    }
}

async function markCompleted(enrollmentId) {
    try {
        const client = getSupabase();
        const { error } = await client
            .from('enrollments')
            .update({ status: 'completed' })
            .eq('id', enrollmentId);

        if (error) throw error;
        alert('Enrollment marked as completed!');
        loadAllEnrollments();

    } catch (error) {
        alert('Error: ' + error.message);
    }
}

// =============================================
// RESULTS MANAGEMENT
// =============================================
async function loadAllResults() {
    const tbody = document.getElementById('resultsTable');

    try {
        const client = getSupabase();
        const { data: results, error } = await client
            .from('results')
            .select(`
                id,
                grade,
                percentage,
                published_date,
                enrollments (
                    users!enrollments_student_id_fkey(full_name),
                    courses(title)
                )
            `)
            .order('published_date', { ascending: false });

        if (error) throw error;

        if (!results || results.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5">
                <div class="empty-state">
                    <div class="empty-icon">📝</div>
                    <h3>No results published yet</h3>
                    <p>Publish results for completed enrollments</p>
                </div>
            </td></tr>`;
            return;
        }

        tbody.innerHTML = results.map(r => `
            <tr>
                <td>${r.enrollments && r.enrollments.users ? r.enrollments.users.full_name : 'Unknown'}</td>
                <td>${r.enrollments && r.enrollments.courses ? r.enrollments.courses.title : 'Unknown'}</td>
                <td><span class="badge badge-success">${r.grade}</span></td>
                <td>${r.percentage}%</td>
                <td>${new Date(r.published_date).toLocaleDateString()}</td>
            </tr>
        `).join('');

    } catch (error) {
        tbody.innerHTML = `<tr><td colspan="5">Error: ${error.message}</td></tr>`;
    }
}

async function openResultModal() {
    // Load completed enrollments that don't have results yet
    const select = document.getElementById('resultEnrollment');
    select.innerHTML = '<option value="">Loading...</option>';

    try {
        const client = getSupabase();
        const { data: enrollments, error } = await client
            .from('enrollments')
            .select(`
                id,
                users!enrollments_student_id_fkey(full_name),
                courses(title)
            `);

        if (error) throw error;

        // Get existing results to exclude
        const { data: existingResults } = await client
            .from('results')
            .select('enrollment_id');

        const resultEnrollmentIds = existingResults ? existingResults.map(r => r.enrollment_id) : [];

        const available = enrollments.filter(e => !resultEnrollmentIds.includes(e.id));

        if (available.length === 0) {
            select.innerHTML = '<option value="">No enrollments available for results</option>';
        } else {
            select.innerHTML = '<option value="">Select enrollment...</option>' +
                available.map(e => `<option value="${e.id}">${e.users ? e.users.full_name : 'Unknown'} - ${e.courses ? e.courses.title : 'Unknown'}</option>`).join('');
        }

    } catch (error) {
        select.innerHTML = `<option value="">Error loading: ${error.message}</option>`;
    }

    document.getElementById('resultModal').classList.add('active');
}

async function publishResult() {
    const enrollmentId = document.getElementById('resultEnrollment').value;
    const grade = document.getElementById('resultGrade').value;
    const percentage = parseInt(document.getElementById('resultPercentage').value);

    if (!enrollmentId || !grade || isNaN(percentage)) {
        alert('Please fill all fields correctly.');
        return;
    }

    try {
        const client = getSupabase();
        const { error } = await client
            .from('results')
            .insert([{
                enrollment_id: enrollmentId,
                grade: grade,
                percentage: percentage,
                published_date: new Date().toISOString()
            }]);

        if (error) throw error;

        alert('Result published successfully!');
        closeModal('resultModal');
        loadAllResults();

    } catch (error) {
        alert('Error publishing result: ' + error.message);
    }
}

// =============================================
// CERTIFICATES MANAGEMENT
// =============================================
async function loadAllCertificates() {
    const tbody = document.getElementById('certificatesTable');

    try {
        const client = getSupabase();
        const { data: certificates, error } = await client
            .from('certificates')
            .select(`
                id,
                certificate_number,
                issue_date,
                download_count,
                enrollments (
                    users!enrollments_student_id_fkey(full_name),
                    courses(title)
                )
            `)
            .order('issue_date', { ascending: false });

        if (error) throw error;

        if (!certificates || certificates.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5">
                <div class="empty-state">
                    <div class="empty-icon">📜</div>
                    <h3>No certificates issued yet</h3>
                    <p>Issue certificates for completed enrollments</p>
                </div>
            </td></tr>`;
            return;
        }

        tbody.innerHTML = certificates.map(c => `
            <tr>
                <td>${c.enrollments && c.enrollments.users ? c.enrollments.users.full_name : 'Unknown'}</td>
                <td>${c.enrollments && c.enrollments.courses ? c.enrollments.courses.title : 'Unknown'}</td>
                <td><code>${c.certificate_number}</code></td>
                <td>${new Date(c.issue_date).toLocaleDateString()}</td>
                <td>${c.download_count || 0}</td>
            </tr>
        `).join('');

    } catch (error) {
        tbody.innerHTML = `<tr><td colspan="5">Error: ${error.message}</td></tr>`;
    }
}

async function openCertificateModal() {
    const select = document.getElementById('certEnrollment');
    select.innerHTML = '<option value="">Loading...</option>';

    try {
        // Get completed enrollments
        const client = getSupabase();
        const { data: enrollments, error } = await client
            .from('enrollments')
            .select(`
                id,
                status,
                users!enrollments_student_id_fkey(full_name),
                courses(title)
            `)
            .eq('status', 'completed');

        if (error) throw error;

        // Get existing certificates to exclude
        const { data: existingCerts } = await client
            .from('certificates')
            .select('enrollment_id');

        const certEnrollmentIds = existingCerts ? existingCerts.map(c => c.enrollment_id) : [];

        const available = enrollments ? enrollments.filter(e => !certEnrollmentIds.includes(e.id)) : [];

        if (available.length === 0) {
            select.innerHTML = '<option value="">No completed enrollments available</option>';
        } else {
            select.innerHTML = '<option value="">Select enrollment...</option>' +
                available.map(e => `<option value="${e.id}">${e.users ? e.users.full_name : 'Unknown'} - ${e.courses ? e.courses.title : 'Unknown'}</option>`).join('');
        }

    } catch (error) {
        select.innerHTML = `<option value="">Error loading: ${error.message}</option>`;
    }

    document.getElementById('certificateModal').classList.add('active');
}

async function issueCertificate() {
    const enrollmentId = document.getElementById('certEnrollment').value;

    if (!enrollmentId) {
        alert('Please select an enrollment.');
        return;
    }

    // Generate a unique certificate number
    const certNumber = 'CERT-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).substring(2, 6).toUpperCase();

    try {
        const client = getSupabase();
        const { error } = await client
            .from('certificates')
            .insert([{
                enrollment_id: enrollmentId,
                certificate_number: certNumber,
                issue_date: new Date().toISOString(),
                download_count: 0
            }]);

        if (error) throw error;

        alert(`Certificate issued successfully!\nCertificate #: ${certNumber}`);
        closeModal('certificateModal');
        loadAllCertificates();
        loadDashboardStats();

    } catch (error) {
        alert('Error issuing certificate: ' + error.message);
    }
}

// =============================================
// MODAL HELPERS
// =============================================
function closeModal(modalId) {
    document.getElementById(modalId).classList.remove('active');
}

// Close modal on overlay click
document.querySelectorAll('.modal-overlay').forEach(overlay => {
    overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
            overlay.classList.remove('active');
        }
    });
});

// Close modal on Escape key
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        document.querySelectorAll('.modal-overlay.active').forEach(m => m.classList.remove('active'));
    }
});
