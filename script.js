/**
 * Quikz - Main Application Logic
 */

// --- Data Management (LocalStorage) ---
const db = {
    get: (key) => {
        try {
            return JSON.parse(localStorage.getItem(`quikz_${key}`) || '[]');
        } catch (e) {
            console.error('Error parsing data for', key, e);
            return [];
        }
    },
    set: (key, data) => {
        try {
            localStorage.setItem(`quikz_${key}`, JSON.stringify(data));
        } catch (e) {
            console.error('Error saving data for', key, e);
            alert('Failed to save data! Storage might be full or disabled.');
        }
    },

    // Initial Seed Data
    init: () => {
        // Check if questions exist (strict null check)
        if (localStorage.getItem('quikz_questions') === null) {
            // Seed some sample questions
            const sampleQuestions = [
                { id: 'q1', subject: 'Math', unit: 'Algebra', text: 'What is 2 + 2?', options: ['3', '4', '5', '6'], correct: 1, level: 'easy' },
                { id: 'q2', subject: 'Math', unit: 'Algebra', text: 'Solve for x: 2x = 10', options: ['2', '5', '10', '20'], correct: 1, level: 'medium' },
                { id: 'q3', subject: 'Science', unit: 'Physics', text: 'What is the unit of Force?', options: ['Newton', 'Joule', 'Watt', 'Pascal'], correct: 0, level: 'easy' }
            ];
            db.set('questions', sampleQuestions);
        }

        // Fix: Check for teacher key, not users
        if (localStorage.getItem('quikz_teacher_key') === null) {
            // Seed a teacher key
            localStorage.setItem('quikz_teacher_key', 'TEACH123');
        }
    }
};

// --- State Management ---
const state = {
    currentUser: null, // { username, role, classSection? }
    currentQuiz: null, // { questions: [], timeLimit: 0, answers: {}, startTime: null, timerId: null }
    tempAssignment: {} // Holds data during assignment creation wizard
};

// --- App Navigation & UI ---
const app = {
    init: () => {
        db.init();
        app.checkSession();
        // Event Listeners for modals
        document.getElementById('confirm-assign-btn').addEventListener('click', teacher.finalizeAssignment);

        // Init Router
        window.addEventListener('hashchange', app.handleRouting);
        app.handleRouting(); // Load initial view
    },

    checkSession: () => {
        const user = sessionStorage.getItem('quikz_user');
        if (user) {
            state.currentUser = JSON.parse(user);
            app.updateNav();
            if (state.currentUser.role === 'teacher') app.navigateTo('teacher-dashboard');
            else app.navigateTo('student-dashboard');
        } else {
            app.navigateTo('landing');
        }
    },

    navigateTo: (viewId) => {
        window.location.hash = viewId;
    },

    handleRouting: () => {
        const hash = window.location.hash.slice(1) || 'landing';
        const viewId = hash;

        document.querySelectorAll('.view').forEach(el => el.classList.add('hidden'));
        const viewEl = document.getElementById(`${viewId}-view`);

        if (viewEl) {
            viewEl.classList.remove('hidden');
        } else {
            console.warn('View not found:', viewId);
            // Optional: Redirect to landing if invalid
            // window.location.hash = 'landing';
            // return;
        }

        // View specific initializations
        if (viewId === 'teacher-dashboard') teacher.loadDashboard();
        if (viewId === 'student-dashboard') student.loadDashboard();
        if (viewId === 'quiz-bank') teacher.initQuizBank();
        if (viewId === 'create-quiz') teacher.initCreateQuiz();
        if (viewId === 'practice-setup') student.initPractice();
        // clear last result if navigating away from results/analysis (optional, but good for cleanup)
        if (viewId !== 'results' && viewId !== 'student-quiz-analysis') {
            state.lastQuizResultId = null;
        }
    },

    updateNav: () => {
        const navHome = document.getElementById('nav-home-btn');
        const navLogout = document.getElementById('nav-logout-btn');

        if (state.currentUser) {
            navHome.classList.remove('hidden');
            navLogout.classList.remove('hidden');
            navHome.onclick = () => app.navigateTo(state.currentUser.role === 'teacher' ? 'teacher-dashboard' : 'student-dashboard');
            navLogout.onclick = auth.logout;
        } else {
            navHome.classList.add('hidden');
            navLogout.classList.add('hidden');
        }
    },

    showModal: (modalId) => document.getElementById(modalId).classList.remove('hidden'),
    closeModal: (modalId) => document.getElementById(modalId).classList.add('hidden'),

    returnToDashboard: () => {
        if (state.currentUser.role === 'teacher') app.navigateTo('teacher-dashboard');
        else app.navigateTo('student-dashboard');
    }
};

// --- Authentication ---
const auth = {
    switchTab: (role, type) => {
        // Toggle tabs
        document.querySelectorAll(`#${role}-auth-view .tab-btn`).forEach(b => b.classList.remove('active'));
        event.target.classList.add('active');

        // Toggle forms
        const formId = `${role}-${type}-form`;
        document.querySelectorAll(`#${role}-auth-view form`).forEach(f => f.classList.add('hidden'));
        document.getElementById(formId).classList.remove('hidden');
    },

    login: (user) => {
        state.currentUser = user;
        sessionStorage.setItem('quikz_user', JSON.stringify(user));
        app.updateNav();
        app.navigateTo(user.role === 'teacher' ? 'teacher-dashboard' : 'student-dashboard');
    },

    logout: () => {
        state.currentUser = null;
        sessionStorage.removeItem('quikz_user');
        app.updateNav();
        app.navigateTo('landing');
    }
};

// Validation Helper
const isValidUsername = (username) => {
    // strict requirement: alphanumeric, underscore allowed but not at start, no spaces
    return /^[a-zA-Z0-9][a-zA-Z0-9_]*$/.test(username);
};

// Teacher Auth Handlers
// Teacher Auth Handlers
document.getElementById('teacher-signin-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const key = document.getElementById('teacher-signin-key').value;
    const username = document.getElementById('teacher-signin-username').value;
    const password = document.getElementById('teacher-signin-password').value; // Added password capture

    if (!isValidUsername(username)) {
        alert('Invalid Username! Usernames cannot contain spaces or special characters (except underscore), and cannot start with an underscore.');
        document.getElementById('teacher-signin-form').reset();
        return;
    }

    // Simplified auth for demo
    if (key === localStorage.getItem('quikz_teacher_key')) {
        auth.login({ username, role: 'teacher' });
    } else {
        alert('Invalid Teacher Key');
        document.getElementById('teacher-signin-form').reset();
    }
});

document.getElementById('teacher-signup-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const key = document.getElementById('teacher-signup-key').value;
    const username = document.getElementById('teacher-signup-username').value;
    const password = document.getElementById('teacher-signup-password').value; // Added password capture

    if (!isValidUsername(username)) {
        alert('Invalid Username! Usernames cannot contain spaces or special characters (except underscore), and cannot start with an underscore.');
        document.getElementById('teacher-signup-form').reset();
        return;
    }

    if (key === localStorage.getItem('quikz_teacher_key')) {
        // In a real app, we'd save the user. Here we just log them in.
        auth.login({ username, role: 'teacher' });
    } else {
        alert('Invalid Teacher Key');
        document.getElementById('teacher-signup-form').reset();
    }
});

// Student Auth Handlers
document.getElementById('student-signin-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const username = document.getElementById('student-signin-username').value;
    const section = document.getElementById('student-signin-section').value;
    const password = document.getElementById('student-signin-password').value; // Added password capture

    if (!isValidUsername(username)) {
        alert('Invalid Username! Usernames cannot contain spaces or special characters (except underscore), and cannot start with an underscore.');
        document.getElementById('student-signin-form').reset();
        return;
    }

    auth.login({ username, role: 'student', classSection: section });
});

document.getElementById('student-signup-form').addEventListener('submit', (e) => {
    e.preventDefault();
    const username = document.getElementById('student-signup-username').value;
    const section = document.getElementById('student-signup-section').value;
    const password = document.getElementById('student-signup-password').value; // Added password capture

    if (!isValidUsername(username)) {
        alert('Invalid Username! Usernames cannot contain spaces or special characters (except underscore), and cannot start with an underscore.');
        document.getElementById('student-signup-form').reset();
        return;
    }

    auth.login({ username, role: 'student', classSection: section });
});


// --- Teacher Features ---
const teacher = {
    loadDashboard: () => {
        const assignments = db.get('assignments').filter(a => a.teacher === state.currentUser.username);
        const list = document.getElementById('teacher-activity-list');
        if (assignments.length === 0) {
            list.innerHTML = '<p class="empty-state">No assignments created yet.</p>';
            return;
        }
        list.innerHTML = assignments.map(a => `
            <div class="card" style="margin-bottom: 1rem; padding: 1rem;">
                <h4>${a.subject} - ${a.unit}</h4>
                <p>Assigned to: ${a.classSection}</p>
                <p>Questions: ${a.questions.length}</p>
                <p>Status: <span style="font-weight:bold; color:${a.status === 'stopped' ? 'var(--error)' : 'var(--success)'}">${a.status === 'stopped' ? 'Stopped' : 'Active'}</span></p>
                <div style="margin-top: 10px;">
                    <button class="btn secondary" onclick="teacher.viewAssignmentResults('${a.id}')">View Results</button>
                    ${a.status !== 'stopped' ? `<button class="btn secondary" style="background-color: var(--error); color: white; border: none; margin-left: 10px;" onclick="teacher.stopAssignment('${a.id}')">Stop Quiz</button>` : ''}
                </div>
            </div>
        `).join('');
    },

    stopAssignment: (assignmentId) => {
        if (!confirm('Are you sure you want to stop this quiz? Students will no longer be able to start it.')) return;

        const assignments = db.get('assignments');
        const index = assignments.findIndex(a => a.id === assignmentId);

        if (index !== -1) {
            assignments[index].status = 'stopped';
            db.set('assignments', assignments);
            teacher.loadDashboard();
        }
    },

    // Quiz Bank
    initQuizBank: () => {
        const questions = db.get('questions');
        const subjects = [...new Set(questions.map(q => q.subject))];
        const units = [...new Set(questions.map(q => q.unit))];

        // Populate filters (simplified, ideally dependent on subject)
        const subjSelect = document.getElementById('bank-subject-select');
        subjSelect.innerHTML = '<option value="">Select Subject</option>' +
            ['Math', 'Science', 'History', 'English', 'CS', 'Programming'].map(s => `<option value="${s}">${s}</option>`).join('');

        const unitSelect = document.getElementById('bank-unit-select');
        unitSelect.innerHTML = '<option value="">Select Unit</option>' +
            ['Unit 1', 'Unit 2', 'Unit 3', 'Unit 4', 'Unit 5'].map(u => `<option value="${u}">${u}</option>`).join('');

        teacher.loadBankQuestions();
    },

    loadBankQuestions: () => {
        const subject = document.getElementById('bank-subject-select').value;
        const unit = document.getElementById('bank-unit-select').value;
        
        // Ensure standard unit filter is available if not programming
        const unitSelect = document.getElementById('bank-unit-select');
        const stdFields = document.getElementById('std-q-fields');
        const progFields = document.getElementById('prog-q-fields');
        const isProgramming = subject === 'Programming';

        if (isProgramming) {
            unitSelect.classList.add('hidden');
            if (stdFields) stdFields.classList.add('hidden');
            if (progFields) progFields.classList.remove('hidden');
            
            // Remove required attribute to allow form submission for programming
            document.querySelectorAll('#std-q-fields input, #std-q-fields select').forEach(el => el.removeAttribute('required'));
        } else {
            unitSelect.classList.remove('hidden');
            if (stdFields) stdFields.classList.remove('hidden');
            if (progFields) progFields.classList.add('hidden');
            
            // Re-populate units if they are missing (safety check)
            if (unitSelect.options.length <= 1) {
                 unitSelect.innerHTML = '<option value="">Select Unit</option>' +
                    ['Unit 1', 'Unit 2', 'Unit 3', 'Unit 4', 'Unit 5'].map(u => `<option value="${u}">${u}</option>`).join('');
            }
        }

        let questions = db.get('questions');
        if (subject) questions = questions.filter(q => q.subject === subject);
        if (unit && !isProgramming) questions = questions.filter(q => q.unit === unit);

        const list = document.getElementById('bank-questions-list');
        if (questions.length === 0) {
            list.innerHTML = '<p class="empty-state">No questions found.</p>';
        } else {
            list.innerHTML = questions.map(q => `
                <div class="question-item">
                    <div style="display:flex; justify-content:space-between;">
                        <strong>${q.subject} / ${q.unit} (${q.level})</strong>
                        <div>
                            <button class="btn text-btn" onclick="teacher.editQuestion('${q.id}')">Edit</button>
                            <button class="btn text-btn" style="color:var(--error)" onclick="teacher.deleteQuestion('${q.id}')">Delete</button>
                        </div>
                    </div>
                    <p>${q.text}</p>
                </div>
            `).join('');
        }
    },

    renderHiddenTestCases: () => {
        const count = parseInt(document.getElementById('prog-hidden-count').value);
        const container = document.getElementById('prog-hidden-cases-container');
        
        let html = '';
        for(let i=1; i<=count; i++) {
            html += `
                <div class="form-group" style="margin-top: 10px; border-top: 1px dashed #ccc; pt-2">
                    <p>Hidden Test Case ${i}</p>
                    <div style="display: flex; gap: 10px;">
                        <textarea id="prog-hidden-input-${i}" placeholder="Input ${i}" style="flex: 1; min-height: 50px;"></textarea>
                        <textarea id="prog-hidden-output-${i}" placeholder="Output ${i}" style="flex: 1; min-height: 50px;"></textarea>
                    </div>
                </div>
            `;
        }
        container.innerHTML = html;
    },

    addQuestion: (e) => {
        e.preventDefault();
        const subject = document.getElementById('bank-subject-select').value;
        const unit = document.getElementById('bank-unit-select').value;

        // Logic change: for Programming, Unit is not required.
        const isProgramming = subject === 'Programming';
        if (!subject || (!unit && !isProgramming)) {
            alert('Please select a Subject and Unit first.');
            return;
        }

        const editId = document.getElementById('edit-q-id').value;
        let questions = db.get('questions');

        const validUnit = isProgramming ? 'General' : unit;

        if (editId) {
            // Update existing
            const index = questions.findIndex(q => q.id === editId);
            if (index !== -1) {
                // Common fields
                let updatedQ = {
                    ...questions[index],
                    subject,
                    unit: validUnit,
                    text: document.getElementById('new-q-text').value,
                    level: document.getElementById('new-q-level').value,
                    type: isProgramming ? 'programming' : 'standard'
                };

                if (isProgramming) {
                    updatedQ.sampleInput = document.getElementById('prog-sample-input').value;
                    updatedQ.sampleOutput = document.getElementById('prog-sample-output').value;
                    updatedQ.hiddenCount = parseInt(document.getElementById('prog-hidden-count').value);
                    updatedQ.hiddenCases = [];
                    for(let i=1; i<=updatedQ.hiddenCount; i++) {
                        updatedQ.hiddenCases.push({
                            input: document.getElementById(`prog-hidden-input-${i}`).value,
                            output: document.getElementById(`prog-hidden-output-${i}`).value
                        });
                    }
                    // Reset standard fields
                    updatedQ.options = [];
                    updatedQ.correct = -1;
                } else {
                     updatedQ.options = [
                        document.getElementById('new-q-opt1').value,
                        document.getElementById('new-q-opt2').value,
                        document.getElementById('new-q-opt3').value,
                        document.getElementById('new-q-opt4').value
                    ];
                    updatedQ.correct = parseInt(document.getElementById('new-q-correct').value);
                }

                if (!teacher.validateQuestion(updatedQ)) {
                    alert("Please fill all fields correctly.");
                    return;
                }

                questions[index] = updatedQ;
                db.set('questions', questions);
                teacher.cancelEdit(); 
            }
        } else {
            // Add new
            let newQ = {
                id: Date.now().toString(),
                subject,
                unit: validUnit,
                text: document.getElementById('new-q-text').value,
                level: document.getElementById('new-q-level').value,
                type: isProgramming ? 'programming' : 'standard'
            };

            if (isProgramming) {
                newQ.sampleInput = document.getElementById('prog-sample-input').value;
                newQ.sampleOutput = document.getElementById('prog-sample-output').value;
                newQ.hiddenCount = parseInt(document.getElementById('prog-hidden-count').value);
                newQ.hiddenCases = [];
                for(let i=1; i<=newQ.hiddenCount; i++) {
                    newQ.hiddenCases.push({
                        input: document.getElementById(`prog-hidden-input-${i}`).value,
                        output: document.getElementById(`prog-hidden-output-${i}`).value
                    });
                }
                newQ.options = [];
                newQ.correct = -1;
            } else {
                 newQ.options = [
                    document.getElementById('new-q-opt1').value,
                    document.getElementById('new-q-opt2').value,
                    document.getElementById('new-q-opt3').value,
                    document.getElementById('new-q-opt4').value
                ];
                newQ.correct = parseInt(document.getElementById('new-q-correct').value);
            }

             if (!teacher.validateQuestion(newQ)) {
                alert("Please fill all fields correctly.");
                return;
            }

            questions.push(newQ);
            db.set('questions', questions);
            document.getElementById('add-question-form').reset();
             // Manually reset hidden inputs container
             document.getElementById('prog-hidden-cases-container').innerHTML = '';
        }

        teacher.loadBankQuestions();
    },

    deleteQuestion: (id) => {
        if (!confirm('Delete this question?')) return;
        const questions = db.get('questions').filter(q => q.id !== id);
        db.set('questions', questions);
        teacher.loadBankQuestions();
    },

    editQuestion: (id) => {
        const q = db.get('questions').find(q => q.id === id);
        if (!q) return;

        // Populate form
        document.getElementById('bank-subject-select').value = q.subject;
        document.getElementById('bank-unit-select').value = q.unit;
        document.getElementById('new-q-level').value = q.level;
        document.getElementById('edit-q-id').value = q.id;
        document.getElementById('new-q-text').value = q.text;

        if (q.type === 'programming') {
            document.getElementById('prog-sample-input').value = q.sampleInput || '';
            document.getElementById('prog-sample-output').value = q.sampleOutput || '';
            document.getElementById('prog-hidden-count').value = q.hiddenCount || 0;
            teacher.renderHiddenTestCases();
            if (q.hiddenCases) {
                q.hiddenCases.forEach((hc, i) => {
                    const idx = i + 1;
                    if(document.getElementById(`prog-hidden-input-${idx}`)) {
                        document.getElementById(`prog-hidden-input-${idx}`).value = hc.input;
                        document.getElementById(`prog-hidden-output-${idx}`).value = hc.output;
                    }
                });
            }
             // Trigger UI update to show programming fields
             teacher.loadBankQuestions(); // This re-renders list but also handles UI toggle based on selected subject in dropdown
        } else {
             document.getElementById('new-q-opt1').value = q.options[0];
            document.getElementById('new-q-opt2').value = q.options[1];
            document.getElementById('new-q-opt3').value = q.options[2];
            document.getElementById('new-q-opt4').value = q.options[3];
            document.getElementById('new-q-correct').value = q.correct;
            // Trigger UI update
             teacher.loadBankQuestions();
        }

        // UI updates
        document.getElementById('save-q-btn').textContent = 'Update Question';
        document.getElementById('cancel-edit-btn').classList.remove('hidden');

        // Scroll to form
        document.querySelector('.add-question-section').scrollIntoView({ behavior: 'smooth' });
    },

    cancelEdit: () => {
        document.getElementById('add-question-form').reset();
        document.getElementById('edit-q-id').value = '';
        document.getElementById('save-q-btn').textContent = 'Add Question';
        document.getElementById('cancel-edit-btn').classList.add('hidden');
        document.getElementById('prog-hidden-cases-container').innerHTML = '';
    },



    // File Upload Handling
    triggerFileUpload: () => {
        document.getElementById('word-upload-input').click();
    },

    handleFileUpload: (event) => {
        const file = event.target.files[0];
        if (!file) return;

        const reader = new FileReader();
        reader.onload = function (loadEvent) {
            const arrayBuffer = loadEvent.target.result;
            mammoth.extractRawText({ arrayBuffer: arrayBuffer })
                .then(function (result) {
                    const text = result.value;
                    teacher.parseQuestionsFromText(text);
                })
                .catch(function (err) {
                    console.error(err);
                    alert("Error reading file: " + err.message);
                });
        };
        reader.readAsArrayBuffer(file);
        // Reset input so same file can be selected again if needed
        event.target.value = '';
    },

    parseQuestionsFromText: (text) => {
        const lines = text.split('\n').map(l => l.trim()).filter(l => l);
        let subject = '';
        let unit = '';
        let currentQ = null;
        let questionsToAdd = [];

        // Regex helpers
        const isSubject = l => l.match(/^Subject:\s*(.+)/i);
        const isUnit = l => l.match(/^Unit:\s*(.+)/i);
        const isQuestion = l => l.match(/^Q:\s*(.+)/i);
        const isOption1 = l => l.match(/^Option 1:\s*(.+)/i);
        const isOption2 = l => l.match(/^Option 2:\s*(.+)/i);
        const isOption3 = l => l.match(/^Option 3:\s*(.+)/i);
        const isOption4 = l => l.match(/^Option 4:\s*(.+)/i);
        const isCorrect = l => l.match(/^Correct Option:\s*(\d)/i);
        const isLevel = l => l.match(/^Level:\s*(.+)/i);
        
        // Programming Specific Regex
        const isType = l => l.match(/^Type:\s*(.+)/i);
        const isSampleInput = l => l.match(/^Sample Input:\s*(.*)/i);
        const isSampleOutput = l => l.match(/^Sample Output:\s*(.*)/i);
        const isHiddenInput = l => l.match(/^Hidden Input (\d+):\s*(.*)/i);
        const isHiddenOutput = l => l.match(/^Hidden Output (\d+):\s*(.*)/i);

        for (const line of lines) {
            let match;

            if (match = isSubject(line)) {
                subject = match[1].trim();
            } else if (match = isUnit(line)) {
                unit = match[1].trim();
            } else if (match = isQuestion(line)) {
                // Save previous question if exists
                if (currentQ) {
                    if (teacher.validateQuestion(currentQ)) questionsToAdd.push(currentQ);
                }
                // Start new question
                currentQ = {
                    id: Date.now().toString() + Math.random().toString(36).substr(2, 5), // unique enough
                    text: match[1].trim(),
                    options: [],
                    correct: 0,
                    level: 'medium', // default
                    subject: subject,
                    unit: unit,
                    type: 'standard' // Default to standard
                };
            } else if (currentQ) {
                if (match = isType(line)) {
                     const typeVal = match[1].trim().toLowerCase();
                     if (typeVal === 'programming') {
                         currentQ.type = 'programming';
                         currentQ.sampleInput = "";
                         currentQ.sampleOutput = "";
                         currentQ.hiddenCases = []; 
                         currentQ.hiddenCount = 0;
                         // Programming doesn't need options/correct
                         delete currentQ.options;
                         delete currentQ.correct;
                     }
                }
                else if (currentQ.type === 'programming') {
                     if (match = isSampleInput(line)) currentQ.sampleInput = match[1].trim();
                     else if (match = isSampleOutput(line)) currentQ.sampleOutput = match[1].trim();
                     else if (match = isHiddenInput(line)) {
                         const idx = parseInt(match[1]) - 1;
                         if (!currentQ.hiddenCases[idx]) currentQ.hiddenCases[idx] = {};
                         currentQ.hiddenCases[idx].input = match[2].trim();
                         // Update count based on max index
                         currentQ.hiddenCount = Math.max(currentQ.hiddenCount || 0, idx + 1);
                     }
                     else if (match = isHiddenOutput(line)) {
                         const idx = parseInt(match[1]) - 1;
                         if (!currentQ.hiddenCases[idx]) currentQ.hiddenCases[idx] = {};
                         currentQ.hiddenCases[idx].output = match[2].trim();
                     }
                     else if (match = isLevel(line)) currentQ.level = match[1].trim().toLowerCase();
                } 
                else {
                    // Standard Question Parsing
                    if (match = isOption1(line)) currentQ.options[0] = match[1].trim();
                    else if (match = isOption2(line)) currentQ.options[1] = match[1].trim();
                    else if (match = isOption3(line)) currentQ.options[2] = match[1].trim();
                    else if (match = isOption4(line)) currentQ.options[3] = match[1].trim();
                    else if (match = isCorrect(line)) currentQ.correct = parseInt(match[1]) - 1; // 1-based in file to 0-based
                    else if (match = isLevel(line)) currentQ.level = match[1].trim().toLowerCase();
                }
            }
        }

        // Add last question
        if (currentQ && teacher.validateQuestion(currentQ)) {
            questionsToAdd.push(currentQ);
        }

        if (questionsToAdd.length === 0) {
            alert("No valid questions found! Please check the file format.");
            return;
        }

        if (!subject || !unit) {
            alert("Warning: Subject or Unit not found in file. Using 'General' if missing.");
            questionsToAdd.forEach(q => {
                if (!q.subject) q.subject = "General";
                if (!q.unit) q.unit = "General";
            });
        }

        // Save to DB
        const existingInfo = db.get('questions');
        db.set('questions', [...existingInfo, ...questionsToAdd]);

        alert(`Successfully added ${questionsToAdd.length} questions!`);
        teacher.initQuizBank(); // Refresh view
    },

    validateQuestion: (q) => {
        if (!q.text) return false;
        
        if (q.type === 'programming') {
            return q.sampleInput && q.sampleOutput && 
                   (!q.hiddenCount || (q.hiddenCases && q.hiddenCases.length === q.hiddenCount));
        } else {
            return q.options.length === 4 &&
                q.options.every(o => o) &&
                q.correct >= 0 && q.correct <= 3;
        }
    },

    // Create Assignment Wizard
    initCreateQuiz: () => {
        state.tempAssignment = {};
        teacher.goToAssignmentStep(1);
        // Populate subjects
        const subjSelect = document.getElementById('assign-subject');
        subjSelect.innerHTML = '<option value="">Select Subject</option>' +
            ['Math', 'Science', 'History', 'English', 'CS', 'Programming'].map(s => `<option value="${s}">${s}</option>`).join('');
    },

    updateAssignmentUnits: () => {
        const subject = document.getElementById('assign-subject').value;
        const unitSelect = document.getElementById('assign-unit');
        
        if (subject === 'Programming') {
            unitSelect.classList.add('hidden');
        } else {
            unitSelect.classList.remove('hidden');
            unitSelect.innerHTML = '<option value="">Select Unit</option>' +
                ['Unit 1', 'Unit 2', 'Unit 3', 'Unit 4', 'Unit 5'].map(u => `<option value="${u}">${u}</option>`).join('');
        }
    },

    goToAssignmentStep: (step) => {
        document.querySelectorAll('.step-wizard .step').forEach(s => s.classList.add('hidden'));
        document.getElementById(`step-${step}`).classList.remove('hidden');

        if (step === 2) {
            state.tempAssignment.subject = document.getElementById('assign-subject').value;
            state.tempAssignment.unit = document.getElementById('assign-unit').value;
            
            const isProgramming = state.tempAssignment.subject === 'Programming';

            if (!state.tempAssignment.subject || (!state.tempAssignment.unit && !isProgramming)) {
                alert('Please select Subject and Unit');
                teacher.goToAssignmentStep(1);
                return;
            }
            // Reset to Auto mode by default when entering step 2
            teacher.toggleSelectionMode('auto');
        }

        if (step === 3) {
            if (!state.tempAssignment.questions || state.tempAssignment.questions.length === 0) {
                alert('Please select at least one question.');
                // Return to step 2
                document.getElementById('step-3').classList.add('hidden');
                document.getElementById('step-2').classList.remove('hidden');
                return;
            }
        }
    },

    toggleSelectionMode: (mode) => {
        const btnAuto = document.getElementById('btn-mode-auto');
        const btnManual = document.getElementById('btn-mode-manual');

        if (mode === 'auto') {
            btnAuto.classList.remove('secondary');
            btnAuto.classList.add('primary');
            btnManual.classList.remove('primary');
            btnManual.classList.add('secondary');

            document.getElementById('auto-select-container').classList.remove('hidden');
            document.getElementById('manual-select-container').classList.add('hidden');
            document.getElementById('assignment-questions-preview').innerHTML = ''; // Clear preview
            state.tempAssignment.questions = []; // Clear selection
        } else {
            btnManual.classList.remove('secondary');
            btnManual.classList.add('primary');
            btnAuto.classList.remove('primary');
            btnAuto.classList.add('secondary');

            document.getElementById('auto-select-container').classList.add('hidden');
            document.getElementById('manual-select-container').classList.remove('hidden');
            teacher.renderManualQuestions();
            state.tempAssignment.questions = []; // Start fresh
            document.getElementById('manual-selected-count').innerText = '0';
            document.getElementById('assignment-questions-preview').innerHTML = '';
        }
    },

    renderManualQuestions: () => {
        const isProgramming = state.tempAssignment.subject === 'Programming';
        const questions = db.get('questions').filter(q =>
            q.subject === state.tempAssignment.subject &&
            (isProgramming || q.unit === state.tempAssignment.unit)
        );

        const list = document.getElementById('manual-questions-list');
        if (questions.length === 0) {
            list.innerHTML = '<p class="empty-state">No questions found for this unit.</p>';
            return;
        }

        list.innerHTML = questions.map(q => `
            <div class="question-item" style="display:flex; align-items:flex-start; gap:10px;">
                <input type="checkbox" id="q-select-${q.id}" onchange="teacher.toggleQuestionSelection('${q.id}')">
                <label for="q-select-${q.id}" style="cursor:pointer; width:100%">
                    <strong>[${q.level}]</strong> ${q.text}
                </label>
            </div>
        `).join('');
    },

    toggleQuestionSelection: (id) => {
        const checkbox = document.getElementById(`q-select-${id}`);
        const allQuestions = db.get('questions');
        const question = allQuestions.find(q => q.id === id);

        if (checkbox.checked) {
            state.tempAssignment.questions = state.tempAssignment.questions || [];
            state.tempAssignment.questions.push(question);
        } else {
            state.tempAssignment.questions = state.tempAssignment.questions.filter(q => q.id !== id);
        }

        document.getElementById('manual-selected-count').innerText = state.tempAssignment.questions.length;

        // Update preview
        document.getElementById('assignment-questions-preview').innerHTML = `
            <p>Selected ${state.tempAssignment.questions.length} questions.</p>
            <ul>${state.tempAssignment.questions.map(q => `<li>${q.text} (${q.level})</li>`).join('')}</ul>
        `;
    },

    autoGenerateQuestions: () => {
        const easyPct = parseInt(document.getElementById('level-easy-pct').value);
        const medPct = parseInt(document.getElementById('level-medium-pct').value);
        const hardPct = parseInt(document.getElementById('level-hard-pct').value);

        if (easyPct + medPct + hardPct !== 100) {
            alert('Percentages must add up to 100%');
            return;
        }

        const isProgramming = state.tempAssignment.subject === 'Programming';
        const allQuestions = db.get('questions').filter(q =>
            q.subject === state.tempAssignment.subject &&
            (isProgramming || q.unit === state.tempAssignment.unit)
        );

        // Simple logic: grab questions based on pct. 
        // In a real app, we'd handle exact counts. Here we just take up to 10 questions total.
        const totalQ = 10;
        const easyCount = Math.round(totalQ * (easyPct / 100));
        const medCount = Math.round(totalQ * (medPct / 100));
        const hardCount = totalQ - easyCount - medCount;

        const selected = [
            ...allQuestions.filter(q => q.level === 'easy').slice(0, easyCount),
            ...allQuestions.filter(q => q.level === 'medium').slice(0, medCount),
            ...allQuestions.filter(q => q.level === 'hard').slice(0, hardCount)
        ];

        state.tempAssignment.questions = selected;

        document.getElementById('assignment-questions-preview').innerHTML = `
            <p>Selected ${selected.length} questions.</p>
            <ul>${selected.map(q => `<li>${q.text} (${q.level})</li>`).join('')}</ul>
        `;
    },

    confirmAssignment: () => {
        state.tempAssignment.classSection = document.getElementById('assign-class-section').value;
        if (!state.tempAssignment.classSection) {
            alert('Please select a class section');
            return;
        }

        // Check if timeLimit is already set for this specific flow
        if (!state.tempAssignment.timeLimit) {
            teacher.showTimerOptions();
            return;
        }

        app.showModal('confirmation-modal');
    },

    showTimerOptions: () => {
        app.showModal('timer-options-modal');
        document.getElementById('timer-choice-buttons').classList.remove('hidden');
        document.getElementById('custom-timer-input').classList.add('hidden');
    },

    resetTimerModal: () => {
        document.getElementById('timer-choice-buttons').classList.remove('hidden');
        document.getElementById('custom-timer-input').classList.add('hidden');
    },

    setTimer: (type) => {
        if (type === 'default') {
            // Default: 5 minutes per question
            const totalQuestions = state.tempAssignment.questions.length;
            state.tempAssignment.timeLimit = totalQuestions * 5 * 60; // in seconds
            app.closeModal('timer-options-modal');
            teacher.confirmAssignment();
        } else if (type === 'custom_view') {
            document.getElementById('timer-choice-buttons').classList.add('hidden');
            document.getElementById('custom-timer-input').classList.remove('hidden');
        } else if (type === 'custom_set') {
            const minutes = parseInt(document.getElementById('custom-time-minutes').value);
            if (!minutes || minutes <= 0) {
                alert('Please enter a valid time in minutes.');
                return;
            }
            state.tempAssignment.timeLimit = minutes * 60; // in seconds
            app.closeModal('timer-options-modal');
            teacher.confirmAssignment();
        }
    },

    finalizeAssignment: () => {
        const assignment = {
            id: Date.now().toString(),
            teacher: state.currentUser.username,
            ...state.tempAssignment,
            status: 'active'
        };

        const assignments = db.get('assignments');
        assignments.push(assignment);
        db.set('assignments', assignments);

        app.closeModal('confirmation-modal');
        app.navigateTo('teacher-dashboard');
    },

    viewAssignmentResults: (assignmentId) => {
        state.currentViewAssignmentId = assignmentId; // Store for back button
        const assignment = db.get('assignments').find(a => a.id === assignmentId);
        const results = db.get('results').filter(r => r.assignmentId === assignmentId);

        app.navigateTo('assignment-results');
        document.getElementById('results-assignment-title').innerText = `Results: ${assignment.subject} - ${assignment.unit} (${assignment.classSection})`;

        const list = document.getElementById('assignment-results-list');
        if (results.length === 0) {
            list.innerHTML = '<p class="empty-state">No students have taken this quiz yet.</p>';
            return;
        }

        list.innerHTML = results.map(r => `
            <div class="card" style="padding: 1rem; display: flex; justify-content: space-between; align-items: center;">
                <div>
                    <h4>${r.student}</h4>
                    <p>Score: ${r.score} / ${r.total}</p>
                    <p class="text-small">${new Date(r.timestamp).toLocaleString()}</p>
                </div>
                <button class="btn primary" onclick="teacher.viewStudentResult('${r.id}')">View Details</button>
            </div>
        `).join('');
    },

    viewStudentResult: (resultId) => {
        const result = db.get('results').find(r => r.id === resultId);
        const assignment = db.get('assignments').find(a => a.id === result.assignmentId);

        app.navigateTo('student-result-details');
        document.getElementById('details-student-name').innerText = `${result.student}'s Result`;
        document.getElementById('details-score').innerText = `Score: ${result.score} / ${result.total}`;

        const list = document.getElementById('student-answers-list');
        list.innerHTML = assignment.questions.map((q, index) => {
            const studentAnswerIdx = result.answers[q.id];
            const isCorrect = studentAnswerIdx === q.correct;
            const studentAnswerText = q.options[studentAnswerIdx] || 'Not Answered';
            const correctAnswerText = q.options[q.correct];

            return `
                <div class="question-item ${isCorrect ? 'correct-answer' : 'wrong-answer'}" style="border-left: 5px solid ${isCorrect ? 'var(--success)' : 'var(--error)'}; padding-left: 1rem;">
                    <p><strong>Q${index + 1}: ${q.text}</strong></p>
                    <p>Student Answer: <span style="color: ${isCorrect ? 'var(--success)' : 'var(--error)'}">${studentAnswerText}</span></p>
                    ${!isCorrect ? `<p>Correct Answer: <span style="color: var(--success)">${correctAnswerText}</span></p>` : ''}
                </div>
            `;
        }).join('');
    },

    backToAssignmentResults: () => {
        if (state.currentViewAssignmentId) {
            teacher.viewAssignmentResults(state.currentViewAssignmentId);
        } else {
            app.navigateTo('teacher-dashboard');
        }
    }
};

document.getElementById('add-question-form').addEventListener('submit', teacher.addQuestion);


// --- Student Features ---
const student = {
    loadDashboard: () => {
        const allAssignments = db.get('assignments');
        const allResults = db.get('results');
        // Filter by student's section and active status
        const myAssignments = allAssignments.filter(a =>
            a.classSection === state.currentUser.classSection &&
            a.status !== 'stopped'
        );

        const list = document.getElementById('pending-assignments-list');
        if (myAssignments.length === 0) {
            list.innerHTML = '<p class="empty-state">No pending assignments.</p>';
            return;
        }

        list.innerHTML = myAssignments.map(a => {
            const result = allResults.find(r =>
                r.assignmentId === a.id &&
                r.student === state.currentUser.username
            );
            const hasTaken = !!result;

            return `
            <div class="card" style="padding: 1rem;">
                <h4>${a.subject} - ${a.unit}</h4>
                <p>${a.questions.length} Questions</p>
                ${hasTaken
                    ? `
                        <div style="display: flex; gap: 10px;">
                            <button class="btn secondary" disabled style="opacity: 0.6; cursor: not-allowed; background-color: var(--secondary-color); color: white;">Completed</button>
                            <button class="btn secondary" onclick="student.viewQuizAnalysis('${result.id}')">View Results</button>
                        </div>
                      `
                    : `<button class="btn primary" onclick="student.startAssignment('${a.id}')">Start Quiz</button>`
                }
            </div>
        `}).join('');
    },

    initPractice: () => {
        const subjSelect = document.getElementById('practice-subject');
        subjSelect.innerHTML = '<option value="">Select Subject</option>' +
            ['Math', 'Science', 'History', 'English', 'CS', 'Programming'].map(s => `<option value="${s}">${s}</option>`).join('');
    },

    updatePracticeUnits: () => {
        const subject = document.getElementById('practice-subject').value;
        const unitSelect = document.getElementById('practice-unit');
        
        if (subject === 'Programming') {
            unitSelect.classList.add('hidden');
            unitSelect.removeAttribute('required');
        } else {
            unitSelect.classList.remove('hidden');
            unitSelect.setAttribute('required', 'true');
            unitSelect.innerHTML = '<option value="">Select Unit</option>' +
                ['Unit 1', 'Unit 2', 'Unit 3', 'Unit 4', 'Unit 5'].map(u => `<option value="${u}">${u}</option>`).join('');
        }
    },

    startAssignment: (assignmentId) => {
        const allResults = db.get('results');
        const hasTaken = allResults.some(r =>
            r.assignmentId === assignmentId &&
            r.student === state.currentUser.username
        );

        if (hasTaken) {
            alert('You have already attempted this quiz.');
            student.loadDashboard();
            return;
        }

        const assignment = db.get('assignments').find(a => a.id === assignmentId);
        if (assignment.status === 'stopped') {
            alert('This assignment has been stopped by the teacher.');
            student.loadDashboard(); // Refresh to remove it from list
            return;
        }
        quiz.start(assignment.questions, assignmentId, assignment.timeLimit);
    },

    startPractice: (e) => {
        e.preventDefault();
        const subject = document.getElementById('practice-subject').value;
        const count = parseInt(document.getElementById('practice-count').value);
        
        const isProgramming = subject === 'Programming';
        let unit = null;
        if (!isProgramming) {
            unit = document.getElementById('practice-unit').value;
        }

        const allQuestions = db.get('questions').filter(q => 
            q.subject === subject && 
            (isProgramming || q.unit === unit)
        );
        // Randomize and slice
        // Randomize and slice
        const selected = allQuestions.sort(() => 0.5 - Math.random()).slice(0, count);

        // Data Migration: Ensure legacy Programming questions have the correct type
        selected.forEach(q => {
            if (q.subject === 'Programming' && !q.type) {
                q.type = 'programming';
            }
        });

        if (selected.length === 0) {
            alert('No questions found for this subject/unit in the Quiz Bank.');
            return;
        }

        quiz.start(selected);
    },

    viewQuizAnalysis: (resultId) => {
        const idToUse = resultId || state.lastQuizResultId; // Use passed ID or fall back to last

        if (!idToUse) {
            alert("No quiz result found.");
            return;
        }

        const result = db.get('results').find(r => r.id === idToUse);
        if (!result) return;

        // Practice quizzes might not be saved in 'assignments', so we need to handle that.
        // BUT current logic only saves results if assignmentId exists (see quiz.submitQuiz).
        // If it's a practice quiz, assignmentId is null, so result isn't saved to DB in current logic.
        // We need to fix that if we want analysis for practice too.
        // For now, let's assume this is for Assignments.

        let questions = [];
        if (result.assignmentId) {
            const assignment = db.get('assignments').find(a => a.id === result.assignmentId);
            questions = assignment ? assignment.questions : [];
        } else {
            // It was a practice quiz or similar. We rely on state.currentQuiz questions if available?
            // If the user refreshed, state is lost. 
            // For robust 'Practice' analysis, we'd need to save practice sessions to DB too.
            // Let's rely on state.currentQuiz if it matches the result, effectively.
            if (state.currentQuiz && state.currentQuiz.questions) {
                questions = state.currentQuiz.questions;
            }
        }

        app.navigateTo('student-quiz-analysis');
        document.getElementById('analysis-score').innerText = `Score: ${result.score} / ${result.total}`;

        const list = document.getElementById('student-analysis-list');
        list.innerHTML = questions.map((q, index) => {
            const studentAnswerIdx = result.answers[q.id];
            const isCorrect = studentAnswerIdx === q.correct;
            const studentAnswerText = q.options[studentAnswerIdx] || 'Not Answered';
            const correctAnswerText = q.options[q.correct];

            return `
                <div class="question-item ${isCorrect ? 'correct-answer' : 'wrong-answer'}" style="border-left: 5px solid ${isCorrect ? 'var(--success)' : 'var(--error)'}; padding-left: 1rem;">
                    <p><strong>Q${index + 1}: ${q.text}</strong></p>
                    <p>Your Answer: <span style="color: ${isCorrect ? 'var(--success)' : 'var(--error)'}">${studentAnswerText}</span></p>
                    ${!isCorrect ? `<p>Correct Answer: <span style="color: var(--success)">${correctAnswerText}</span></p>` : ''}
                </div>
            `;
        }).join('');
    }
};

document.getElementById('practice-setup-form').addEventListener('submit', student.startPractice);


// --- Quiz Engine ---
const quiz = {
    start: (questions, assignmentId = null, timeLimit = null) => {
        // Calculate default time limit if not provided (5 mins per question)
        const computedTimeLimit = timeLimit || (questions.length * 5 * 60);

        state.currentQuiz = {
            questions: questions,
            assignmentId: assignmentId,
            currentIndex: 0,
            answers: {},
            timeLimit: computedTimeLimit,
            startTime: Date.now(),
            timerId: null,
            tempAnswer: null // Track current unsaved selection
        };

        app.navigateTo('quiz-interface');
        // Init temp answer for first question
        const firstQ = questions[0];
        state.currentQuiz.tempAnswer = undefined; // Will be set in render or just undefined if no save

        quiz.renderQuestion();
        quiz.startTimer();
        quiz.renderNavigator();
    },

    renderQuestion: () => {
        const q = state.currentQuiz.questions[state.currentQuiz.currentIndex];
        document.getElementById('current-q-num').innerText = state.currentQuiz.currentIndex + 1;
        document.getElementById('total-q-num').innerText = state.currentQuiz.questions.length;

        const container = document.getElementById('quiz-container');
        const viewSection = document.getElementById('quiz-interface-view');

        if (q.type === 'programming') {
             // Split View for Programming - Use Full Width
             viewSection.classList.add('full-width');
             
             // HIDE standard Save/Clear buttons for programming
             document.querySelector('.answer-controls').classList.add('hidden');
             
             // Initial code in editor: restore from answer or empty
             const existingCode = state.currentQuiz.answers[q.id] || '';

             container.innerHTML = `
                <div class="quiz-split-container">
                    <div class="quiz-left-panel">
                        <div class="quiz-question">${q.text}</div>
                        <div class="sample-io-container">
                            <div class="io-block">
                                <strong>Sample Input:</strong>
                                <pre>${q.sampleInput || ''}</pre>
                            </div>
                            <div class="io-block">
                                <strong>Sample Output:</strong>
                                <pre>${q.sampleOutput || ''}</pre>
                            </div>
                        </div>
                    </div>
                    <div class="quiz-right-panel">
                        <div style="margin-bottom: 0.5rem;">
                            <select id="prog-lang-select-${q.id}" class="language-select" 
                                style="width: 100%; padding: 0.5rem; background: rgba(0,0,0,0.3); color: var(--text); border: 1px solid var(--surface); border-radius: var(--radius-sm);"
                                onchange="quiz.updateMonacoLanguage('${q.id}', this.value)">
                                <option value="">Select Language</option>
                                <option value="c">C</option>
                                <option value="cpp">C++</option>
                                <option value="python" selected>Python</option>
                                <option value="java">Java</option>
                                <option value="javascript">JavaScript</option>
                                <option value="csharp">C#</option>
                                <option value="ruby">Ruby</option>
                                <option value="go">Go</option>
                                <option value="swift">Swift</option>
                                <option value="kotlin">Kotlin</option>
                                <option value="php">PHP</option>
                                <option value="rust">Rust</option>
                            </select>
                        </div>
                        <!-- Monaco Container -->
                        <div id="monaco-container-${q.id}" class="code-editor" style="flex: 1; border: 1px solid var(--surface); border-radius: var(--radius-sm); overflow: hidden;"></div>
                        
                        <div class="code-controls">
                            <button type="button" class="btn secondary" onclick="quiz.runCode(event)">Run Code</button>
                            <button type="button" class="btn primary" onclick="quiz.submitProgrammingAnswer('${q.id}', event)">Submit Answer</button>
                        </div>
                        <!-- Persistent Console: Removed 'hidden' class -->
                        <div id="console-output" class="console-output"></div>
                        <div style="text-align: right; margin-top: 5px;">
                             ${state.currentQuiz.answers[q.id] ? '<span style="color: var(--success); font-weight: bold;">Answer Saved</span>' : '<span style="color: var(--text-light); font-style: italic;">Not Saved</span>'}
                        </div>
                    </div>
                </div>
             `;

             // Initialize Monaco
             setTimeout(() => {
                 // Essential for CDN usage: Configure workers
                 window.MonacoEnvironment = {
                     getWorkerUrl: function(workerId, label) {
                         return `data:text/javascript;charset=utf-8,${encodeURIComponent(`
                             self.MonacoEnvironment = {
                                 baseUrl: 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.45.0/min/'
                             };
                             importScripts('https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.45.0/min/vs/base/worker/workerMain.js');`
                         )}`;
                     }
                 };

                 require.config({ paths: { 'vs': 'https://cdnjs.cloudflare.com/ajax/libs/monaco-editor/0.45.0/min/vs' }});
                 require(['vs/editor/editor.main'], function() {
                     const container = document.getElementById(`monaco-container-${q.id}`);
                     if (!container) return; // Guard
                     
                     if (quiz.currentEditor) {
                         quiz.currentEditor.dispose();
                     }

                     quiz.currentEditor = monaco.editor.create(container, {
                         value: existingCode,
                         // Default to python so it looks good immediately
                         language: 'python', 
                         theme: 'vs-dark',
                         automaticLayout: true,
                         minimap: { enabled: false },
                         fontSize: 14,
                         scrollBeyondLastLine: false,
                         roundedSelection: false,
                         readOnly: false,
                         cursorStyle: 'line',
                         contextmenu: true
                     });

                     // Bind change event
                     quiz.currentEditor.onDidChangeModelContent(() => {
                         const val = quiz.currentEditor.getValue();
                         // Update state silently
                         state.currentQuiz.answers[q.id] = val;
                     });
                     
                     // Try to set language if saved
                     // (We need to save language preference to do this perfectly, currently defaulting to plain)
                 });
             }, 100);
        } else {
            // Standard Multiple Choice - Normal Width
            viewSection.classList.remove('full-width');
            document.querySelector('.answer-controls').classList.remove('hidden');

            container.innerHTML = `
                <div class="quiz-question">${q.text}</div>
                <div class="quiz-options">
                    ${q.options.map((opt, idx) => `
                        <div class="quiz-option ${state.currentQuiz.tempAnswer === idx ? 'selected' : ''}" 
                             onclick="quiz.selectOption(${idx})">
                            ${opt}
                        </div>
                    `).join('')}
                </div>
                <div style="text-align: center; margin-top: 5px; min-height: 1.2em;">
                    ${state.currentQuiz.answers[q.id] !== undefined ? '<span style="color: var(--success); font-weight: bold;">Answer Saved</span>' : '<span style="color: var(--text-light); font-style: italic;">Not Saved</span>'}
                </div>
            `;
        }

        // Button states
        document.getElementById('prev-q-btn').classList.toggle('hidden', state.currentQuiz.currentIndex === 0);
        
        // Next button is shown unless it's the last question
        // User request: "below that code editor next button should present for going to next question"
        // Our navigation buttons are outside #quiz-container in .quiz-controls, so they persist below.
        document.getElementById('next-q-btn').classList.toggle('hidden', state.currentQuiz.currentIndex === state.currentQuiz.questions.length - 1);

        // Show submit ONLY at the last question
        const isLast = state.currentQuiz.currentIndex === state.currentQuiz.questions.length - 1;
        if (isLast) {
            document.getElementById('submit-quiz-btn').classList.remove('hidden');
        } else {
            document.getElementById('submit-quiz-btn').classList.add('hidden');
        }

        // Update Navigator
        quiz.renderNavigator();
    },

    // Programming Simulation
    // Piston API Integration
    // Programming Simulation
    // Piston API Integration
    runCode: async (e) => {
        if(e) e.preventDefault(); // Prevent page refresh
        
        const qId = state.currentQuiz.questions[state.currentQuiz.currentIndex].id;
        
        let code = "";
        if (quiz.currentEditor) {
            code = quiz.currentEditor.getValue();
        } else {
             code = state.currentQuiz.answers[qId] || "";
        }

        const consoleOut = document.getElementById('console-output');
        consoleOut.classList.remove('hidden');

        if(!code.trim()) {
            consoleOut.innerText = "Error: Code is empty.";
            return;
        }

        const lang = document.getElementById(`prog-lang-select-${qId}`).value || 'python';
        const runBtn = document.querySelector('.quiz-right-panel .code-controls button.secondary'); // Run button
        
        // UI Loading
        consoleOut.innerText = 'Compiling and Running...'; 
        if(runBtn) runBtn.disabled = true;

        try {
            // Get Sample Input from current question
            const currentQ = state.currentQuiz.questions[state.currentQuiz.currentIndex];
            const stdinContent = currentQ.sampleInput || "";

            // Helper will handle mapped names
            const res = await quiz.executeTestCase(code, lang, stdinContent);

            let output = "";
            let isError = false;

            // Check for Compilation Output
            if (res.compile) {
                if (res.compile.code !== 0) {
                    isError = true;
                    output += `> Compilation Error:\n${res.compile.output}\n`;
                } else if (res.compile.output) {
                     output += `> Compilation:\n${res.compile.output}\n`;
                }
            }

            // Check for Runtime Output
            if (res.run) {
                if (res.run.output) {
                    output += `> Output:\n${res.run.output}`;
                } else {
                     if (res.run.code === 0) {
                         if (!output) output += "> Program executed successfully.\n(No output to display. Did you forget to print something?)";
                     } else {
                         output += `> Program exited with code ${res.run.code}.`;
                     }
                }
            } else if (!isError && res.message) {
                 output += `Error: ${res.message}`;
            } else if (!isError && !output) {
                 output = "Error: Invalid response from execution server.";
            }

            consoleOut.innerText = output.trim();
             // Auto-Scroll
            consoleOut.scrollTop = consoleOut.scrollHeight;

        } catch (error) {
            consoleOut.innerText = `Error: ${error.message}`;
        } finally {
            if(runBtn) runBtn.disabled = false;
        }
    },
    
    updateMonacoLanguage: (qId, lang) => {
        if (!quiz.currentEditor) return;
        
        // Map common IDs to Monaco IDs
        let monacoLang = 'plaintext';
        switch(lang) {
            case 'c': monacoLang = 'c'; break;
            case 'cpp': monacoLang = 'cpp'; break;
            case 'java': monacoLang = 'java'; break;
            case 'python': monacoLang = 'python'; break;
            case 'javascript': monacoLang = 'javascript'; break;
            case 'csharp': monacoLang = 'csharp'; break;
            case 'go': monacoLang = 'go'; break;
            case 'ruby': monacoLang = 'ruby'; break;
            case 'rust': monacoLang = 'rust'; break;
            case 'php': monacoLang = 'php'; break;
            case 'swift': monacoLang = 'swift'; break;
            case 'kotlin': monacoLang = 'kotlin'; break;
        }
        
        monaco.editor.setModelLanguage(quiz.currentEditor.getModel(), monacoLang);
    },

    // Helper: Execute Single Test Case
    executeTestCase: async (code, lang, input) => {
        // Map common language names to Piston runtime versions if needed, or use "*"
        // Same mapping as runCode, simplified here
        const pistonPayload = {
            language: lang,
            version: "*",
            files: [{ content: code }],
            stdin: input
        };
        
        // Handle C/C++/Java filenames
        if (lang === 'c') pistonPayload.files[0].name = 'main.c';
        if (lang === 'cpp') pistonPayload.files[0].name = 'main.cpp';
        if (lang === 'java') pistonPayload.files[0].name = 'Main.java';

        try {
            const response = await fetch('https://emkc.org/api/v2/piston/execute', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(pistonPayload)
            });
            return await response.json();
        } catch (e) {
            return { run: { output: `API Error: ${e.message}`, code: 1 } };
        }
    },

    updateCodeAnswer: (qId, code) => {
        // Redundant with Monaco change listener but kept for fallback
        state.currentQuiz.answers[qId] = code;
    },

    renderNavigator: () => {
        const navContainer = document.getElementById('question-navigator');
        if (!navContainer) return;

        navContainer.innerHTML = state.currentQuiz.questions.map((q, idx) => {
            const isActive = idx === state.currentQuiz.currentIndex;
            const isSaved = state.currentQuiz.answers[q.id] !== undefined;
            // Use specific status class if available, else fallback to 'attempted' if saved
            const statusClass = (state.currentQuiz.questionStatus && state.currentQuiz.questionStatus[q.id]) 
                                ? state.currentQuiz.questionStatus[q.id] 
                                : (isSaved ? 'attempted' : '');
            
            return `
                <div class="nav-bubble ${isActive ? 'active' : ''} ${statusClass}" 
                     onclick="quiz.goToQuestion(${idx})">
                    ${idx + 1}
                </div>
            `;
        }).join('');
    },

    goToQuestion: (index) => {
         if (index < 0 || index >= state.currentQuiz.questions.length) return;
         if (index === state.currentQuiz.currentIndex) return;

         // Save current temp answer if needed (auto-save logic handles persistence)
         // Simply switch index and render
         state.currentQuiz.currentIndex = index;
         quiz.renderQuestion();
    },

    submitProgrammingAnswer: async (qId, e) => {
        if(e) e.preventDefault();
        
        let code = "";
        if (quiz.currentEditor) {
            code = quiz.currentEditor.getValue();
        } else {
             code = state.currentQuiz.answers[qId] || "";
        }

        if(!code.trim()) {
            alert('Please write some code before submitting.');
            return;
        }

        const q = state.currentQuiz.questions[state.currentQuiz.currentIndex];
        const consoleOut = document.getElementById('console-output');
        const submitBtn = document.querySelector('.quiz-right-panel .code-controls button.primary');
        
        // UI Loading State
        consoleOut.classList.remove('hidden');
        consoleOut.innerHTML = 'Running Test Cases... <span class="loading-spinner"></span>';
        submitBtn.disabled = true;
        submitBtn.innerText = "Grading...";

        try {
            const lang = document.getElementById(`prog-lang-select-${qId}`).value || 'python';
            
            // 1. Run Sample Case
            const sampleRes = await quiz.executeTestCase(code, lang, q.sampleInput || '');
            const sampleOut = (sampleRes.run ? sampleRes.run.stdout : '').trim();
            const sampleErr = (sampleRes.run ? sampleRes.run.stderr : '').trim();
            const compileErr = (sampleRes.compile ? sampleRes.compile.stderr : '').trim();

            if (compileErr) {
                consoleOut.innerHTML = `<span style="color:var(--error)">Compilation Error:</span>\n${compileErr}`;
                quiz.markQuestionStatus(qId, 'status-wrong');
                return;
            }

            const expectedSample = (q.sampleOutput || '').trim();
            const samplePassed = sampleOut === expectedSample;

            if (!samplePassed) {
                 consoleOut.innerHTML = `<span style="color:var(--error)">Sample Test Case Failed!</span>
Expected:
${expectedSample}

Actual:
${sampleOut || sampleErr || '(No Output)'}`;
                 quiz.markQuestionStatus(qId, 'status-wrong');
                 return; // Fail result (0%)
            }

            // Sample Passed! Now check Hidden Cases
            let outputLog = `<span style="color:var(--success)">Sample Test Case Passed</span>`;
            consoleOut.innerHTML = outputLog + `\nRunning Hidden Cases...`;
            
            const rawHiddenCases = q.hiddenCases || []; 
            // Filter out empty/invalid test cases (often created if teacher leaves fields blank)
            const hiddenCases = rawHiddenCases.filter(tc => (tc.input && tc.input.trim()) || (tc.output && tc.output.trim()));
            
            if (rawHiddenCases.length > 0 && hiddenCases.length === 0) {
                 consoleOut.innerHTML += `\n<span style="color:var(--text-light)">Note: Hidden test cases defined but appear empty. Skipping.</span>`;
            } else if (hiddenCases.length === 0) {
                 consoleOut.innerHTML += `\n<span style="color:var(--text-light)">Warning: No hidden test cases found (0). Score based on Sample only.</span>`;
            } else {
                 consoleOut.innerHTML += `\n<span style="color:var(--text-light)">Running ${hiddenCases.length} Hidden Test Case(s)...</span>`;
            } 
            let hiddenPassedCount = 0;
            let allHiddenPassed = true;

            for (let i = 0; i < hiddenCases.length; i++) {
                 const testCase = hiddenCases[i];
                 const res = await quiz.executeTestCase(code, lang, testCase.input);
                 const actual = (res.run ? res.run.stdout : '').trim();
                 
                 if (actual === (testCase.output || '').trim()) {
                     hiddenPassedCount++;
                     outputLog += `\n<span style="color:var(--success)">Hidden Test Case ${i + 1} Passed</span>`;
                     // Live update
                     consoleOut.innerHTML = outputLog + `\nRunning Hidden Case ${i + 2}...`;
                 } else {
                     allHiddenPassed = false;
                     outputLog += `\n<span style="color:var(--error)">Hidden Test Case ${i + 1} Failed</span>`;
                     consoleOut.innerHTML = outputLog;
                     break; // STOP checking further
                 }
            }

            // Scoring Logic with Safety Check
            let statusClass = 'status-wrong'; 
            let score = 0;
            const intendedHiddenCount = q.hiddenCount || 0;

            // Debug Data for User to verify their question
            if (score === 0) { // Only log if we haven't failed early
                // consoleOut.innerHTML += `\n<span style="color:var(--text-muted); font-size:0.8em">Debug: Intended=${intendedHiddenCount}, Active=${hiddenCases.length}</span>`;
            }

            if (hiddenCases.length === 0) {
                 if (intendedHiddenCount > 0) {
                     // CASE: Teacher wanted hidden cases, but they are empty/invalid (Filtered out)
                     // Penalize: Only Sample passed.
                     statusClass = 'status-basic';
                     score = 20; 
                     consoleOut.innerHTML += `\n<span style="color:var(--warning)">Warning: Hidden test cases were expected but are empty/invalid. Score limited to Sample Check.</span>`;
                 } else {
                     // CASE: Intentionally 0 hidden cases
                     statusClass = 'status-full';
                     score = 100;
                 }
            } else {
                // Normal Logic
                if (allHiddenPassed) {
                    statusClass = 'status-full'; // Green
                    score = 100;
                } else if (hiddenPassedCount > 0) {
                    statusClass = 'status-half'; // Orange
                    score = 50;
                } else {
                    statusClass = 'status-basic'; // Blue (Only sample passed)
                    score = 20;
                }
            }

            // --- Marks Calculation ---
            // User specified: "score given to particular question is 10"
            const questionMarks = 10; 
            const awardedMarks = (score / 100) * questionMarks;

            // Final Output Update
            consoleOut.innerHTML = outputLog + `\n<hr style="border-color:var(--glass-border); margin: 5px 0;"><strong>Score: ${score}% (${awardedMarks} / ${questionMarks} Marks)</strong>`;
            
            // Auto-scroll to bottom
            consoleOut.scrollTop = consoleOut.scrollHeight;

            quiz.markQuestionStatus(qId, statusClass);
            quiz.saveProgrammingScore(qId, score);

        } catch (err) {
            consoleOut.innerText = `Error: ${err.message}`;
        } finally {
            submitBtn.disabled = false;
            submitBtn.innerText = "Submit Answer";
        }
    },

    markQuestionStatus: (qId, statusClass) => {
         // Update state (we might need a dedicated 'status' map in state.currentQuiz)
         if (!state.currentQuiz.questionStatus) state.currentQuiz.questionStatus = {};
         state.currentQuiz.questionStatus[qId] = statusClass;
         
         quiz.renderNavigator(); // Re-render bubbles with new class
    },

    saveProgrammingScore: (qId, score) => {
         state.currentQuiz.answers[qId] = state.currentQuiz.answers[qId] || ""; // Ensure answer exists
         state.currentQuiz.programmingScores = state.currentQuiz.programmingScores || {};
         state.currentQuiz.programmingScores[qId] = score;
         
         // Update UI directly to avoid re-rendering (which would wipe console output)
         const statusContainer = document.querySelector(`#monaco-container-${qId}`).nextElementSibling.nextElementSibling.nextElementSibling;
         // The structure is: monaco -> controls -> console -> status div
         // Better to use a specific class or ID if possible, but structure seems stable
         if (statusContainer) {
             statusContainer.innerHTML = '<span style="color: var(--success); font-weight: bold;">Answer Saved</span>';
         }
    },

    selectOption: (idx) => {
        state.currentQuiz.tempAnswer = idx;
        quiz.renderQuestion(); // Re-render to show selection
    },

    saveAnswer: () => {
        const q = state.currentQuiz.questions[state.currentQuiz.currentIndex];
        if (state.currentQuiz.tempAnswer === undefined || state.currentQuiz.tempAnswer === null) {
            alert('Please select an option first.');
            return;
        }
        state.currentQuiz.answers[q.id] = state.currentQuiz.tempAnswer;
        quiz.renderQuestion(); // To update "Saved" status
    },

    clearAnswer: () => {
        const q = state.currentQuiz.questions[state.currentQuiz.currentIndex];
        state.currentQuiz.tempAnswer = undefined;
        delete state.currentQuiz.answers[q.id];
        quiz.renderQuestion();
    },

    nextQuestion: () => {
        if (state.currentQuiz.currentIndex < state.currentQuiz.questions.length - 1) {
            state.currentQuiz.currentIndex++;
            // Load saved answer into temp for viewing/editing
            const q = state.currentQuiz.questions[state.currentQuiz.currentIndex];
            state.currentQuiz.tempAnswer = state.currentQuiz.answers[q.id];
            quiz.renderQuestion();
        }
    },

    prevQuestion: () => {
        if (state.currentQuiz.currentIndex > 0) {
            state.currentQuiz.currentIndex--;
            // Load saved answer into temp for viewing/editing
            const q = state.currentQuiz.questions[state.currentQuiz.currentIndex];
            state.currentQuiz.tempAnswer = state.currentQuiz.answers[q.id];
            quiz.renderQuestion();
        }
    },

    startTimer: () => {
        const timerEl = document.getElementById('quiz-timer');
        state.currentQuiz.timerId = setInterval(() => {
            state.currentQuiz.timeLimit--;

            const mins = Math.floor(state.currentQuiz.timeLimit / 60);
            const secs = state.currentQuiz.timeLimit % 60;
            timerEl.innerText = `Time: ${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;

            if (state.currentQuiz.timeLimit <= 0) {
                clearInterval(state.currentQuiz.timerId);
                alert('Time is up! Submitting quiz.');
                quiz.submitQuiz(true);
            }
        }, 1000);
    },

    submitQuiz: (force = false) => {
        // Check if all answered
        const allAnswered = state.currentQuiz.questions.every(q => state.currentQuiz.answers[q.id] !== undefined);
        if (!force && !allAnswered) {
            alert('Please answer all questions before submitting.');
            return;
        }

        clearInterval(state.currentQuiz.timerId);

        // Calculate Score
        let score = 0;
        state.currentQuiz.questions.forEach(q => {
            if (q.type === 'programming') {
                // Use the calculated programming scores (0-100%)
                // Scale to 10 points per question
                const percentage = state.currentQuiz.programmingScores ? (state.currentQuiz.programmingScores[q.id] || 0) : 0;
                score += (percentage / 100) * 10;
            } else {
                if (state.currentQuiz.answers[q.id] === q.correct) {
                    score += 10; // 10 points per question
                }
            }
        });

        const totalPossible = state.currentQuiz.questions.length * 10;

        // Save Result
        if (state.currentQuiz.assignmentId) {
            const result = {
                id: Date.now().toString(),
                assignmentId: state.currentQuiz.assignmentId,
                student: state.currentUser.username,
                score: score,
                total: totalPossible,
                answers: state.currentQuiz.answers,
                timestamp: new Date().toISOString()
            };
            const results = db.get('results');
            results.push(result);
            db.set('results', results);

            // Store ID for immediate analysis view
            state.lastQuizResultId = result.id;
        }

        // Show Results
        app.navigateTo('results');
        document.getElementById('final-score').innerText = score;
        document.getElementById('total-score').innerText = totalPossible;

        if (score === totalPossible) document.getElementById('result-message').innerText = "Perfect Score! Outstanding!";
        else if (score > totalPossible * 0.7) document.getElementById('result-message').innerText = "Great job! Keep it up.";
        else document.getElementById('result-message').innerText = "Good effort. Keep practicing!";
    }
};

// Initialize App
app.init();
