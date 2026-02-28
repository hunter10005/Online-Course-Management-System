// Load results on result.html
if (document.getElementById('resultsList')) {
    loadResults();
}

async function loadResults() {
    const resultsList = document.getElementById('resultsList');

    try {
        const client = getSupabase();
        const { data: authData } = await client.auth.getUser();
        const user = authData?.user;

        if (!user) return;

        // First get user's enrollment IDs
        const { data: userEnrollments, error: enrollError } = await client
            .from('enrollments')
            .select('id')
            .eq('student_id', user.id);

        if (enrollError) throw enrollError;

        if (!userEnrollments || userEnrollments.length === 0) {
            resultsList.innerHTML = '<p>No results available yet.</p>';
            return;
        }

        const enrollmentIds = userEnrollments.map(e => e.id);

        // Now fetch results for those enrollments
        const { data: results, error } = await client
            .from('results')
            .select(`
                grade,
                percentage,
                published_date,
                enrollment_id,
                enrollments (
                    courses (
                        title
                    )
                )
            `)
            .in('enrollment_id', enrollmentIds);

        if (error) throw error;

        if (!results || results.length === 0) {
            resultsList.innerHTML = `
                <div class="empty-state">
                    <i data-lucide="award" style="width:48px;height:48px;opacity:0.3;margin-bottom:1rem;"></i>
                    <p>No results have been published yet.</p>
                </div>`;
            if (window.lucide) window.lucide.createIcons();
            return;
        }

        resultsList.innerHTML = results.map((result, index) => `
            <div class="result-card" data-aos="fade-up" data-aos-delay="${index * 100}">
                <div>
                    <h3>${result.enrollments.courses.title}</h3>
                    <p style="color:var(--text-muted); font-size:0.85rem;">
                        <i data-lucide="calendar" style="width:12px;height:12px;display:inline-block;margin-right:4px;"></i>
                        Published: ${new Date(result.published_date).toLocaleDateString()}
                    </p>
                </div>
                <div style="text-align: right;">
                    <div class="result-grade">${result.grade}</div>
                    <div class="result-percentage">${result.percentage}%</div>
                </div>
            </div>
        `).join('');

        if (window.lucide) window.lucide.createIcons();

    } catch (error) {
        resultsList.innerHTML = `<p>Error loading results: ${error.message}</p>`;
    }
}