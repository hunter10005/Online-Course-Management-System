// Handle payment form submission
if (document.getElementById('paymentForm')) {
    document.getElementById('paymentForm').addEventListener('submit', async (e) => {
        e.preventDefault();

        const courseId = new URLSearchParams(window.location.search).get('course_id');
        const paymentMessage = document.getElementById('paymentMessage');

        try {
            const client = window.supabaseClient;
            const { data: authData } = await client.auth.getUser();
            const user = authData?.user;

            if (!user) {
                window.location.href = 'login.html';
                return;
            }

            // Check if already enrolled
            const { data: existingEnrollment } = await client
                .from('enrollments')
                .select('id')
                .eq('student_id', user.id)
                .eq('course_id', courseId)
                .single();

            if (existingEnrollment) {
                showPaymentMessage('You are already enrolled in this course!', 'error');
                setTimeout(() => {
                    window.location.href = 'dashboard.html';
                }, 2000);
                return;
            }

            // Create enrollment
            const { data: enrollment, error: enrollError } = await client
                .from('enrollments')
                .insert([
                    {
                        student_id: user.id,
                        course_id: courseId,
                        status: 'enrolled'
                    }
                ])
                .select()
                .single();

            if (enrollError) throw enrollError;

            // Get course price
            const { data: course } = await client
                .from('courses')
                .select('price')
                .eq('id', courseId)
                .single();

            // Record dummy payment
            // Note: 'payments' table is optional, let's just complete enrollment
            // We'll skip payments insert if the table doesn't exist
            try {
                await client
                    .from('payments')
                    .insert([
                        {
                            enrollment_id: enrollment.id,
                            amount: course.price,
                            payment_method: 'dummy_credit_card',
                            status: 'completed'
                        }
                    ]);
            } catch (pErr) {
                console.warn("Payments table skip/fail:", pErr);
            }

            showPaymentMessage('Payment successful! You are now enrolled in the course.', 'success');

            // Redirect to dashboard after successful enrollment
            setTimeout(() => {
                window.location.href = 'dashboard.html';
            }, 2000);

        } catch (error) {
            showPaymentMessage(`Error: ${error.message}`, 'error');
        }
    });
}

function showPaymentMessage(message, type) {
    const paymentMessage = document.getElementById('paymentMessage');
    paymentMessage.textContent = message;
    paymentMessage.className = `alert alert-${type === 'success' ? 'success' : 'danger'}`;
    paymentMessage.style.display = 'block';
}