// Load certificates on certificate.html
if (document.getElementById('certificatesList')) {
    loadCertificates();
}

async function loadCertificates() {
    const certificatesList = document.getElementById('certificatesList');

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
            certificatesList.innerHTML = '<p>No certificates available yet. Complete courses to earn certificates.</p>';
            return;
        }

        const enrollmentIds = userEnrollments.map(e => e.id);

        // Now fetch certificates for those enrollments
        const { data: certificates, error } = await client
            .from('certificates')
            .select(`
                certificate_number,
                issue_date,
                download_count,
                enrollment_id,
                enrollments (
                    courses (
                        title
                    )
                )
            `)
            .in('enrollment_id', enrollmentIds);

        if (error) throw error;

        if (!certificates || certificates.length === 0) {
            certificatesList.innerHTML = `
                <div class="empty-state">
                    <i data-lucide="award" style="width:48px;height:48px;opacity:0.3;margin-bottom:1rem;"></i>
                    <p>Complete courses to earn your certificates.</p>
                </div>`;
            if (window.lucide) window.lucide.createIcons();
            return;
        }

        // Get user's full name for certificates
        const { data: userData } = await client
            .from('users')
            .select('full_name')
            .eq('id', user.id)
            .single();

        const userName = userData ? userData.full_name : user.email;

        certificatesList.innerHTML = certificates.map((cert, index) => `
            <div class="certificate-card" data-aos="fade-up" data-aos-delay="${index * 100}">
                <div>
                    <h3>${cert.enrollments.courses.title}</h3>
                    <p class="certificate-number">Ref: ${cert.certificate_number}</p>
                    <p style="color:var(--text-muted); font-size:0.85rem;">
                         <i data-lucide="calendar" style="width:12px;height:12px;display:inline-block;margin-right:4px;"></i>
                         Issued: ${new Date(cert.issue_date).toLocaleDateString()}
                    </p>
                </div>
                <button onclick="downloadCertificate('${cert.certificate_number}', '${cert.enrollments.courses.title}', '${userName}')" class="btn btn-primary btn-sm">
                    <i data-lucide="download"></i>
                    Download
                </button>
            </div>
        `).join('');

        if (window.lucide) window.lucide.createIcons();

    } catch (error) {
        certificatesList.innerHTML = `<p>Error loading certificates: ${error.message}</p>`;
    }
}

// Simulate certificate download
async function downloadCertificate(certificateNumber, courseName, studentName) {
    try {
        const client = getSupabase();
        // Get current download count, increment manually
        const { data: certData, error: fetchError } = await client
            .from('certificates')
            .select('download_count')
            .eq('certificate_number', certificateNumber)
            .single();

        if (fetchError) throw fetchError;

        const newCount = (certData.download_count || 0) + 1;

        // Update download count
        const { error } = await client
            .from('certificates')
            .update({ download_count: newCount })
            .eq('certificate_number', certificateNumber);

        if (error) throw error;

        // Create a premium certificate HTML
        const certificateHTML = `
            <!DOCTYPE html>
            <html>
            <head>
                <title>Certificate | ${courseName}</title>
                <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;700&family=Outfit:wght@600;800&display=swap" rel="stylesheet">
                <style>
                    body { font-family: 'Inter', sans-serif; background: #0f172a; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 40px; }
                    .certificate { 
                        position: relative;
                        width: 900px; 
                        padding: 60px; 
                        background: white; 
                        border: 20px solid #1e293b;
                        box-shadow: 0 40px 100px rgba(0,0,0,0.5);
                        text-align: center;
                        overflow: hidden;
                    }
                    .certificate::before {
                        content: '';
                        position: absolute;
                        top: -50px; left: -50px;
                        width: 200px; height: 200px;
                        background: #6366f1;
                        opacity: 0.1;
                        transform: rotate(45deg);
                    }
                    h1 { font-family: 'Outfit', sans-serif; color: #1e293b; font-size: 3.5rem; margin-bottom: 0.5rem; text-transform: uppercase; letter-spacing: 2px; }
                    .subtitle { font-size: 1.25rem; color: #64748b; margin-bottom: 3rem; font-weight: 500; }
                    .student-name { font-family: 'Outfit', sans-serif; color: #6366f1; font-size: 4rem; margin: 1rem 0; text-decoration: underline; }
                    .course-text { font-size: 1.5rem; color: #475569; margin: 2rem 0; }
                    .course-name { font-weight: 700; color: #0f172a; font-size: 2rem; }
                    .footer-grid { display: flex; justify-content: space-between; align-items: flex-end; margin-top: 5rem; text-align: left; }
                    .meta-item { color: #64748b; font-size: 1rem; }
                    .meta-item span { display: block; color: #0f172a; font-weight: 700; font-family: monospace; }
                    .seal { width: 120px; height: 120px; background: #6366f1; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-weight: 800; font-size: 2rem; border: 8px double white; box-shadow: 0 10px 20px rgba(99,102,241,0.3); }
                </style>
            </head>
            <body>
                <div class="certificate">
                    <div class="seal" style="position: absolute; top: 40px; right: 40px;">CM</div>
                    <h1>Certificate</h1>
                    <p class="subtitle">OF COMPLETION</p>
                    <p style="color: #64748b;">This professional credential is awarded to</p>
                    <h2 class="student-name">${studentName}</h2>
                    <p class="course-text">for demonstrating mastery in the curriculum of</p>
                    <h3 class="course-name">${courseName}</h3>
                    
                    <div class="footer-grid">
                        <div class="meta-item">
                            ID: <span>${certificateNumber}</span>
                        </div>
                        <div class="signature-block" style="text-align: center;">
                            <div style="width:200px; height:1px; background:#cbd5e1; margin-bottom:10px;"></div>
                            <span style="color:#64748b; font-size:0.8rem;">Authorized Registrar</span>
                        </div>
                        <div class="meta-item">
                            ISSUED: <span>${new Date().toLocaleDateString()}</span>
                        </div>
                    </div>
                </div>
            </body>
            </html>
        `;

        // Create download link
        const blob = new Blob([certificateHTML], { type: 'text/html' });
        const url = window.URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `Certificate_${certificateNumber}.html`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        window.URL.revokeObjectURL(url);

        alert('Certificate downloaded successfully!');

    } catch (error) {
        alert('Error downloading certificate: ' + error.message);
    }
}