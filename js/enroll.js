// Get course ID from URL
const urlParams = new URLSearchParams(window.location.search);
const courseId = urlParams.get('course_id');

if (courseId && document.getElementById('courseDetails')) {
    loadCourseDetails(courseId);
}

async function loadCourseDetails(courseId) {
    const courseDetailsDiv = document.getElementById('courseDetails');
    const coursePriceSpan = document.getElementById('coursePrice');

    try {
        const client = window.supabaseClient;
        const { data: course, error } = await client
            .from('courses')
            .select('*')
            .eq('id', courseId)
            .single();

        if (error) throw error;

        courseDetailsDiv.innerHTML = `
            <h2>${course.title}</h2>
            <p>${course.description || 'No description available'}</p>
            <p><strong>Duration:</strong> ${course.duration_weeks} weeks</p>
            <p><strong>Price:</strong> $${course.price}</p>
        `;

        coursePriceSpan.textContent = course.price;

    } catch (error) {
        courseDetailsDiv.innerHTML = `<p>Error loading course details: ${error.message}</p>`;
    }
}