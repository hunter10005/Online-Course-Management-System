// Using global window.getSupabase()

// Load courses on courses.html
if (document.getElementById('courseList')) {
    initCourseLibrary();
}

// Load enrolled courses on dashboard
if (document.getElementById('enrolledCourses')) {
    loadEnrolledCourses();
}

async function initCourseLibrary() {
    const courseList = document.getElementById('courseList');
    const searchInput = document.getElementById('courseSearch');
    const filterBtns = document.querySelectorAll('.filter-btn');

    let allCourses = [];
    let activeCategory = 'all';
    let searchTerm = '';

    try {
        console.log('🚀 Initializing Course Library...');
        allCourses = await loadCoursesData();

        if (allCourses.length === 0) {
            console.warn('⚠️ No courses returned from database.');
        }

        renderCourses(allCourses);

        // Filter Logic
        const applyFilters = () => {
            const filtered = allCourses.filter(course => {
                const matchesSearch = course.title.toLowerCase().includes(searchTerm) ||
                    (course.description && course.description.toLowerCase().includes(searchTerm));
                const matchesCategory = activeCategory === 'all' || course.category === activeCategory;
                return matchesSearch && matchesCategory;
            });
            renderCourses(filtered);
        };

        if (searchInput) {
            searchInput.addEventListener('input', (e) => {
                searchTerm = e.target.value.toLowerCase();
                applyFilters();
            });
        }

        filterBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                filterBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                activeCategory = btn.dataset.category;
                applyFilters();
            });
        });

    } catch (err) {
        console.error('❌ Init Error:', err);
        courseList.innerHTML = `<div class="alert alert-danger" style="grid-column: 1/-1;">
            <strong>Setup Error:</strong> ${err.message}<br>
            <small>Tip: Check your Supabase API keys in js/supabase.js</small>
        </div>`;
    }
}

async function loadCoursesData() {
    try {
        const client = getSupabase();
        const { data: courses, error } = await client.from('courses').select('*');
        if (error) throw error;
        return courses || [];
    } catch (error) {
        console.error('Error fetching courses:', error);
        return [];
    }
}

async function renderCourses(courses) {
    const courseList = document.getElementById('courseList');
    const client = getSupabase();

    try {
        // Get enrollment status
        let enrolledCourses = [];
        const { data: authData } = await client.auth.getUser();
        const user = authData?.user;

        if (user) {
            const { data: enrollments } = await client
                .from('enrollments')
                .select('course_id')
                .eq('student_id', user.id);
            enrolledCourses = enrollments ? enrollments.map(e => e.course_id) : [];
        }

        if (!courses || courses.length === 0) {
            courseList.innerHTML = `
                <div class="empty-state" style="grid-column: 1/-1;">
                    <i data-lucide="search-x" style="width:48px;height:48px;opacity:0.3;margin-bottom:1rem;"></i>
                    <h3>No matching courses</h3>
                    <p>Try adjusting your search or filter settings.</p>
                </div>`;
            if (window.lucide) window.lucide.createIcons();
            return;
        }

        courseList.innerHTML = courses.map((course, index) => {
            const isEnrolled = enrolledCourses.includes(course.id);
            const imageUrl = course.image_url || 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6';

            return `
                <div class="course-card" data-aos="fade-up" data-aos-delay="${(index % 4) * 50}">
                    <div class="course-image">
                        <img src="${imageUrl}" alt="${course.title}">
                    </div>
                    <div class="course-content">
                        <h3>${course.title}</h3>
                        <p>${course.description || 'No description available'}</p>
                        <div class="course-meta">
                            <span class="course-price">$${course.price}</span>
                            <span class="course-duration">
                                <i data-lucide="clock" style="width:14px;height:14px;"></i>
                                ${course.duration_weeks} weeks
                            </span>
                        </div>
                        <div style="margin-top: auto;">
                            ${isEnrolled ?
                    '<span class="btn btn-outline btn-block" style="opacity:0.7;">Enrolled</span>' :
                    `<a href="enroll.html?course_id=${course.id}" class="btn btn-primary btn-block">Enroll Now</a>`
                }
                        </div>
                    </div>
                </div>
            `;
        }).join('');

        if (window.lucide) window.lucide.createIcons();

    } catch (error) {
        courseList.innerHTML = `<div class="alert alert-danger">Rendering Error: ${error.message}</div>`;
    }
}


async function loadEnrolledCourses() {
    const enrolledCoursesDiv = document.getElementById('enrolledCourses');

    try {
        const client = getSupabase();
        const { data: authData } = await client.auth.getUser();
        const user = authData?.user;

        if (!user) return;

        const { data: enrollments, error } = await client
            .from('enrollments')
            .select(`
                id,
                course_id,
                status,
                progress,
                enrolled_at,
                courses (*)
            `)
            .eq('student_id', user.id);

        if (error) throw error;

        if (!enrollments || enrollments.length === 0) {
            enrolledCoursesDiv.innerHTML = `
                <div class="empty-state">
                    <i data-lucide="book-open" style="width:48px;height:48px;opacity:0.3;margin-bottom:1rem;"></i>
                    <p>You haven't enrolled in any courses yet.</p>
                </div>`;
            if (window.lucide) window.lucide.createIcons();
            return;
        }

        enrolledCoursesDiv.innerHTML = enrollments.map((enrollment, index) => {
            const course = enrollment.courses;
            const imageUrl = course.image_url || 'https://images.unsplash.com/photo-1497633762265-9d179a990aa6';
            const progress = enrollment.progress || 0;

            return `
                <div class="course-card" data-aos="fade-up" data-aos-delay="${(index % 4) * 50}">
                    <div class="course-image">
                        <img src="${imageUrl}" alt="${course.title}">
                    </div>
                    <div class="course-content">
                        <h3>${course.title}</h3>
                        
                        <div class="progress-container">
                            <div class="progress-header">
                                <span>Learning Progress</span>
                                <span>${progress}%</span>
                            </div>
                            <div class="progress-bar-bg">
                                <div class="progress-bar-fill" style="width: ${progress}%"></div>
                            </div>
                        </div>

                        <div class="course-meta">
                            <span class="badge badge-${enrollment.status === 'completed' ? 'success' : 'info'}">${enrollment.status}</span>
                            <span style="font-size: 0.8rem; color: var(--text-muted);">
                                ${new Date(enrollment.enrolled_at).toLocaleDateString()}
                            </span>
                        </div>
                        <a href="result.html?course_id=${course.id}" class="btn btn-outline btn-block" style="margin-top:1rem;">Continue Learning</a>
                    </div>
                </div>
            `;
        }).join('');

        if (window.lucide) window.lucide.createIcons();

        // Update dashboard stats
        document.getElementById('enrolledCount').textContent = enrollments.length;

        // Count completed courses
        const completedCount = enrollments.filter(e => e.status === 'completed').length;
        document.getElementById('completedCount').textContent = completedCount;

    } catch (error) {
        enrolledCoursesDiv.innerHTML = `<p>Error loading enrolled courses: ${error.message}</p>`;
    }
}

// Load user info on dashboard
if (document.getElementById('userName')) {
    loadUserInfo();
}

async function loadUserInfo() {
    try {
        const client = getSupabase();
        const { data: authData } = await client.auth.getUser();
        const user = authData?.user;

        if (!user) return;

        const { data: userData, error } = await client
            .from('users')
            .select('full_name, roles(name)')
            .eq('id', user.id)
            .single();

        if (error) throw error;

        document.getElementById('userName').textContent = userData.full_name || user.email;
        document.getElementById('userRole').textContent = userData.roles.name;

        // Get certificate count using enrollments for this user
        const { data: userEnrollments } = await client
            .from('enrollments')
            .select('id')
            .eq('student_id', user.id);

        if (userEnrollments && userEnrollments.length > 0) {
            const enrollmentIds = userEnrollments.map(e => e.id);
            const { count: certCount } = await client
                .from('certificates')
                .select('*', { count: 'exact', head: true })
                .in('enrollment_id', enrollmentIds);

            document.getElementById('certificateCount').textContent = certCount || 0;
        }

    } catch (error) {
        console.error('Error loading user info:', error);
    }
}
