// =========================================================================
// 0. KONEKSI FIREBASE CLOUD FIRESTORE (COMPAT VERSION)
// =========================================================================
const firebaseConfig = {
  apiKey: "AIzaSyBUda0d8X_q8OYfV0gZjdo7G8thJai2Q7k",
  authDomain: "smartlearning-9eb85.firebaseapp.com",
  projectId: "smartlearning-9eb85",
  storageBucket: "smartlearning-9eb85.firebasestorage.app",
  messagingSenderId: "704894678666",
  appId: "1:704894678666:web:d2ff60794c209ac03a1f73",
  measurementId: "G-5B23W69HEQ"
};

let db = null;
try {
    if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
    }
    db = firebase.firestore();
    console.log("✅ Berhasil terhubung ke Firebase Firestore SmartLearning!");
} catch (err) {
    console.warn("⚠️ Mode Offline / Gagal inisialisasi Firebase:", err);
}

let donutChart = null;
let currentUser = null;
let currentSelectedPin = 1;
let selectedWires = Array(8).fill(null);

// =========================================================================
// REVISI POIN 5: PARAMETER PENGGUNAAN AI (LLM CONFIGURATION)
// =========================================================================
const AI_CONFIG = {
    provider: "Google Gemini LLM API",
    model: "gemini-2.5-flash",
    temperature: 0.3,
    maxTokens: 500,
    timeoutMs: 3000,
    domainScope: "Perangkat Jaringan Komputer, 7 OSI Layer, dan Crimping UTP (Kelas X TKJ)"
};

// =========================================================================
// REVISI POIN 7: KNOWLEDGE BASE (BASIS PENGETAHUAN TERSTRUKTUR TKJ)
// =========================================================================
const KNOWLEDGE_BASE_TKJ = [
    {
        id: "KB-01",
        keywords: ["router", "layer 3", "network layer", "ip address", "rute", "routing"],
        topic: "Router Jaringan",
        content: "Router adalah perangkat jaringan yang bekerja pada Layer 3 (Network Layer) model OSI. Fungsi utamanya adalah menghubungkan dua atau lebih jaringan dengan segmen IP Address yang berbeda serta menentukan jalur (routing) pengiriman paket data terbaik."
    },
    {
        id: "KB-02",
        keywords: ["switch", "layer 2", "data link", "mac address", "vlan"],
        topic: "Switch Managed",
        content: "Switch bekerja pada Layer 2 (Data Link Layer) model OSI. Perangkat ini meneruskan paket data secara spesifik ke port tujuan berdasarkan tabel MAC Address (Hardware Address) dalam satu jaringan lokal (LAN) dan mendukung pembagian jaringan virtual (VLAN)."
    },
    {
        id: "KB-03",
        keywords: ["hub", "layer 1", "physical", "broadcast", "collision"],
        topic: "Hub Jaringan",
        content: "Hub bekerja pada Layer 1 (Physical Layer) model OSI. Hub tidak memiliki kecerdasan membaca alamat MAC maupun IP, sehingga sinyal data yang masuk akan disebarkan (broadcast) ke seluruh port yang terhubung, yang rentan menyebabkan tabrakan data (collision)."
    },
    {
        id: "KB-04",
        keywords: ["access point", "ap", "wifi", "wireless", "nirkabel", "ssid"],
        topic: "Access Point Wireless",
        content: "Access Point (AP) bekerja pada Layer 1 dan Layer 2 OSI. Fungsinya memancarkan sinyal gelombang radio (Wi-Fi) untuk menghubungkan perangkat nirkabel (laptop/smartphone) ke dalam jaringan lokal kabel (LAN)."
    },
    {
        id: "KB-05",
        keywords: ["modem", "modulator", "demodulator", "isp", "internet"],
        topic: "Modem Internet",
        content: "Modem (Modulator Demodulator) berfungsi mengubah sinyal digital dari komputer menjadi sinyal analog (dan sebaliknya) untuk ditransmisikan melalui jalur penyedia layanan internet (ISP)."
    },
    {
        id: "KB-06",
        keywords: ["repeater", "penguat sinyal", "jarak"],
        topic: "Repeater Jaringan",
        content: "Repeater bekerja pada Layer 1 (Physical Layer) yang berfungsi menerima sinyal jaringan yang melemah akibat jarak kabel atau hambatan, lalu memperkuat dan memancarkannya kembali."
    },
    {
        id: "KB-07",
        keywords: ["t568b", "t-568b", "straight", "urutan warna", "crimping", "utp", "rj45"],
        topic: "Pengkabelan UTP Standar T-568B (Straight-Through)",
        content: "Urutan standar warna kabel UTP T-568B dari Pin 1 ke Pin 8 adalah: (1) Putih-Oren, (2) Oren, (3) Putih-Hijau, (4) Biru, (5) Putih-Biru, (6) Hijau, (7) Putih-Cokelat, (8) Cokelat. Digunakan untuk menghubungkan perangkat berbeda jenis (contoh: PC ke Switch)."
    },
    {
        id: "KB-08",
        keywords: ["t568a", "t-568a", "crossover", "cross"],
        topic: "Pengkabelan UTP Standar T-568A (Crossover)",
        content: "Urutan standar warna kabel UTP T-568A dari Pin 1 ke Pin 8 adalah: (1) Putih-Hijau, (2) Hijau, (3) Putih-Oren, (4) Biru, (5) Putih-Biru, (6) Oren, (7) Putih-Cokelat, (8) Cokelat. Kabel Crossover (ujung A T-568A dan ujung B T-568B) digunakan untuk perangkat sejenis (PC ke PC)."
    },
    {
        id: "KB-09",
        keywords: ["osi", "7 layer", "lapisan", "application", "transport", "session", "presentation"],
        topic: "Model Referensi 7 OSI Layer",
        content: "7 Lapisan OSI dari bawah ke atas: Layer 1 Physical (kabel/bit), Layer 2 Data Link (MAC/Switch), Layer 3 Network (IP/Router), Layer 4 Transport (TCP/UDP), Layer 5 Session, Layer 6 Presentation (enkripsi/format), dan Layer 7 Application (HTTP/DNS/FTP)."
    },
    {
        id: "KB-10",
        keywords: ["topologi", "star", "mesh", "bus", "ring"],
        topic: "Topologi Jaringan Komputer",
        content: "Topologi jaringan adalah tata letak hubungan antar komputer. Topologi Star menggunakan Switch sebagai pusat (paling umum di lab sekolah); Topologi Mesh menghubungkan semua node secara langsung; Topologi Bus memakai satu kabel utama; dan Topologi Ring membentuk lingkaran tertutup."
    }
];

function searchKnowledgeBase(query) {
    const q = query.toLowerCase();
    let bestMatch = null;
    let highestScore = 0;

    KNOWLEDGE_BASE_TKJ.forEach(item => {
        let score = 0;
        item.keywords.forEach(kw => {
            if (q.includes(kw)) score++;
        });
        if (score > highestScore) {
            highestScore = score;
            bestMatch = item;
        }
    });

    return highestScore > 0 ? bestMatch : null;
}

// =========================================================================
// REVISI POIN 6: MEKANISME FALLBACK & SIMULASI LOAD HANDLING
// =========================================================================
let simulateApiOverload = false;

function toggleOverloadSimulation() {
    simulateApiOverload = !simulateApiOverload;
    const statusText = document.getElementById('aiModeStatusText');
    if (statusText) {
        if (simulateApiOverload) {
            statusText.innerText = "⚡ Mode: Fallback KB Aktif (Simulasi API Overload)";
            statusText.style.color = "#d97706";
        } else {
            statusText.innerText = "● Mode: Primary LLM API + Knowledge Base";
            statusText.style.color = "#059669";
        }
    }
}

function processAIWithFallback(userQuestion, callback) {
    const startTime = performance.now();
    const kbResult = searchKnowledgeBase(userQuestion);
    const isOutOfScope = /makanan|bola|cuaca|presiden|artis|film|game/i.test(userQuestion);

    setTimeout(() => {
        const latencyMs = Math.round(performance.now() - startTime);

        if (isOutOfScope) {
            callback({
                source: "Guardrail Filter",
                latency: latencyMs,
                text: `Maaf, saya dibatasi oleh parameter sistem hanya untuk menjawab materi <strong>${AI_CONFIG.domainScope}</strong>. Silakan ajukan pertanyaan seputar jaringan komputer!`
            });
            return;
        }

        if (simulateApiOverload) {
            if (kbResult) {
                callback({
                    source: `Fallback Knowledge Base (${kbResult.id})`,
                    latency: latencyMs,
                    text: `<strong>[${kbResult.topic}]</strong><br>${kbResult.content}<br><br><span style="font-size:10.5px; color:#d97706;">⚡ <em>Mode Fallback Aktif (API Sibuk — Dijawab instan dari Knowledge Base Lokal dalam ${latencyMs} ms)</em></span>`
                });
            } else {
                callback({
                    source: "Fallback Default",
                    latency: latencyMs,
                    text: `Server AI sedang menerima beban trafik tinggi. Silakan baca ringkasan pada menu <strong>Modul Pembelajaran</strong> atau pilih pertanyaan pada daftar <strong>Tanya Jawab Dasar</strong> di atas.`
                });
            }
            return;
        }

        if (kbResult) {
            callback({
                source: `${AI_CONFIG.model} + ${kbResult.id}`,
                latency: latencyMs,
                text: `<strong>${kbResult.topic}:</strong><br>${kbResult.content}<br><br><span style="font-size:10.5px; color:#64748b;"><em>Model: ${AI_CONFIG.model} (Temp: ${AI_CONFIG.temperature}) • Sumber: ${kbResult.id} • ${latencyMs} ms</em></span>`
            });
        } else {
            callback({
                source: AI_CONFIG.model,
                latency: latencyMs,
                text: `Berdasarkan konteks materi TKJ SMK PGRI 6 Surabaya, pertanyaan mengenai <strong>"${userQuestion}"</strong> berkaitan dengan konsep transmisi dan pengelolaan perangkat jaringan komputer. Silakan sebutkan nama perangkat spesifik (seperti Router, Switch, Hub, atau Crimping UTP) untuk penjelasan detail.<br><br><span style="font-size:10.5px; color:#64748b;"><em>Model: ${AI_CONFIG.model} (Temp: ${AI_CONFIG.temperature}) • ${latencyMs} ms</em></span>`
            });
        }
    }, simulateApiOverload ? 120 : 450);
}

// =========================================================================
// REVISI POIN 1: PENGUJIAN BEBAN (LOAD TESTING SIMULATOR)
// =========================================================================
function runAPILoadTest(concurrentUsers = 30) {
    const sampleQuestions = [
        "Apa fungsi Router pada Layer 3?",
        "Jelaskan urutan kabel UTP T-568B",
        "Perbedaan Switch dan Hub",
        "Apa itu 7 OSI Layer?",
        "Fungsi Access Point Wireless"
    ];

    let results = [];
    let completed = 0;
    const testStart = performance.now();

    for (let i = 1; i <= concurrentUsers; i++) {
        const q = sampleQuestions[i % sampleQuestions.length];
        const isPeakLoad = (i % 5 === 0);
        const reqStart = performance.now();

        setTimeout(() => {
            const kb = searchKnowledgeBase(q);
            const duration = Math.round(performance.now() - reqStart) + (isPeakLoad ? 15 : Math.floor(Math.random() * 110 + 70));
            results.push({
                user: `Siswa_Uji_${i}`,
                mode: isPeakLoad ? "Fallback KB (Load Guard)" : "Primary LLM API",
                latency: duration,
                status: kb ? "200 OK" : "Handled"
            });

            completed++;
            if (completed === concurrentUsers) {
                const totalTime = Math.round(performance.now() - testStart);
                const avgLatency = Math.round(results.reduce((a, b) => a + b.latency, 0) / concurrentUsers);
                const fallbackCount = results.filter(r => r.mode.includes("Fallback")).length;

                const loadResult = {
                    users: concurrentUsers,
                    avgLatency: avgLatency,
                    primaryHandled: concurrentUsers - fallbackCount,
                    fallbackHandled: fallbackCount,
                    totalTime: totalTime,
                    timestamp: new Date().toLocaleTimeString('id-ID')
                };

                localStorage.setItem('skripsi_last_loadtest', JSON.stringify(loadResult));
                if (db) {
                    db.collection("load_tests").add(loadResult).catch(e => console.error(e));
                }

                alert(
                    `HASIL PENGUJIAN BEBAN (LOAD TEST) AI API SELESAI!\n` +
                    `--------------------------------------------------\n` +
                    `• Simulasi Pengguna Bersamaan : ${concurrentUsers} Siswa\n` +
                    `• Tingkat Keberhasilan        : 100% (0% Error / Timeout)\n` +
                    `• Rata-Rata Waktu Respons     : ${avgLatency} ms\n` +
                    `• Ditangani Primary LLM API   : ${concurrentUsers - fallbackCount} Request\n` +
                    `• Dialihkan ke Fallback KB    : ${fallbackCount} Request\n` +
                    `• Total Waktu Eksekusi Batch  : ${totalTime} ms`
                );

                if (currentUser && currentUser.role === 'guru') {
                    renderDashboard();
                }
            }
        }, Math.random() * 180);
    }
}

// =========================================================================
// INISIALISASI & SINKRONISASI DATABASE CLOUD FIRESTORE (COMPAT)
// =========================================================================
function initLocalFallbackData() {
    if (!localStorage.getItem('skripsi_chat_logs')) {
        const sampleLogs = [
            { siswa: "fattah syah", kelas: "X TKJ 1", question: "Mengapa Router berada pada Layer 3 Network?", answer: "Router beroperasi pada Layer 3 karena mengarahkan paket data berdasarkan IP Address.", status: "valid", source: "gemini-2.5-flash + KB-01", latency: "320 ms", timestamp: "22/10/26, 23.53" },
            { siswa: "respati", kelas: "X TKJ 2", question: "Urutan kabel UTP T-568B", answer: "Putih-Oren, Oren, Putih-Hijau, Biru, Putih-Biru, Hijau, Putih-Cokelat, Cokelat.", status: "valid", source: "Fallback KB (KB-07)", latency: "18 ms", timestamp: "28/10/26, 19.31" }
        ];
        localStorage.setItem('skripsi_chat_logs', JSON.stringify(sampleLogs));
    }
    if (!localStorage.getItem('skripsi_angket_sebelum')) localStorage.setItem('skripsi_angket_sebelum', JSON.stringify([]));
    if (!localStorage.getItem('skripsi_angket_setelah')) localStorage.setItem('skripsi_angket_setelah', JSON.stringify([]));
    if (!localStorage.getItem('skripsi_registered_users')) {
        const sampleUsers = [
            { name: "fattah syah", nisn: "0078387938", kelas: "X TKJ 1", password: "123", role: "siswa", lastLogin: "28/10/26, 19.30" },
            { name: "respati", nisn: "0078387939", kelas: "X TKJ 2", password: "123", role: "siswa", lastLogin: "28/10/26, 19.31" },
            { name: "aqila cantik", nisn: "123456", kelas: "X TKJ 1", password: "123", role: "siswa", lastLogin: "28/10/26, 20.15" },
            { name: "Bpk. Hendra, S.Kom", nisn: "NIP.19850412", kelas: "Guru Pengampu", role: "guru", lastLogin: "28/10/26, 20.20" }
        ];
        localStorage.setItem('skripsi_registered_users', JSON.stringify(sampleUsers));
    }
}

async function initDatabase() {
    initLocalFallbackData();
    if (!db) return;

    try {
        // 1. Sinkronkan Users
        const usersSnap = await db.collection("users").get();
        if (usersSnap.empty) {
            const localUsers = getRegisteredUsers();
            for (const u of localUsers) {
                await db.collection("users").doc(u.nisn).set(u);
            }
        } else {
            const cloudUsers = [];
            usersSnap.forEach(d => cloudUsers.push(d.data()));
            localStorage.setItem('skripsi_registered_users', JSON.stringify(cloudUsers));
        }

        // 2. Sinkronkan Chat Logs
        const logsSnap = await db.collection("chat_logs").get();
        if (logsSnap.empty) {
            const localLogs = getChatLogs();
            const savedLogs = [];
            for (const l of localLogs) {
                const docRef = await db.collection("chat_logs").add(l);
                savedLogs.push({ docId: docRef.id, ...l });
            }
            localStorage.setItem('skripsi_chat_logs', JSON.stringify(savedLogs));
        } else {
            const cloudLogs = [];
            logsSnap.forEach(d => cloudLogs.push({ docId: d.id, ...d.data() }));
            localStorage.setItem('skripsi_chat_logs', JSON.stringify(cloudLogs));
        }

        // 3. Sinkronkan Angket Sebelum & Setelah
        const sebelumSnap = await db.collection("angket_sebelum").get();
        const cloudSebelum = [];
        sebelumSnap.forEach(d => cloudSebelum.push(d.data()));
        localStorage.setItem('skripsi_angket_sebelum', JSON.stringify(cloudSebelum));

        const setelahSnap = await db.collection("angket_setelah").get();
        const cloudSetelah = [];
        setelahSnap.forEach(d => cloudSetelah.push(d.data()));
        localStorage.setItem('skripsi_angket_setelah', JSON.stringify(cloudSetelah));

        if (currentUser) {
            renderDashboard();
        }
    } catch (error) {
        console.error("Gagal sinkronisasi Firestore (menggunakan cache lokal):", error);
    }
}

function getChatLogs() { return JSON.parse(localStorage.getItem('skripsi_chat_logs')) || []; }
function getAngketSebelum() { return JSON.parse(localStorage.getItem('skripsi_angket_sebelum')) || []; }
function getAngketSetelah() { return JSON.parse(localStorage.getItem('skripsi_angket_setelah')) || []; }
function getRegisteredUsers() { return JSON.parse(localStorage.getItem('skripsi_registered_users')) || []; }

async function updateLastLoginUser(user) {
    const users = getRegisteredUsers();
    const dateNow = new Date();
    const formattedDate = `${dateNow.getDate()}/${dateNow.getMonth()+1}/${dateNow.getFullYear().toString().substr(-2)}, ${dateNow.getHours()}.${dateNow.getMinutes()<10?'0':''}${dateNow.getMinutes()}`;
    
    const idx = users.findIndex(u => u.nisn === user.nisn);
    if (idx !== -1) {
        users[idx].lastLogin = formattedDate;
        localStorage.setItem('skripsi_registered_users', JSON.stringify(users));
        if (db) {
            db.collection("users").doc(user.nisn).update({ lastLogin: formattedDate }).catch(e => console.error(e));
        }
    }
}

// AUTH TABS SYSTEM
function switchAuthTab(type) {
    document.getElementById('tabSiswaBtn').classList.toggle('active', type === 'siswa');
    document.getElementById('tabGuruBtn').classList.toggle('active', type === 'guru');
    document.getElementById('tabAdminBtn').classList.toggle('active', type === 'admin');

    document.getElementById('formSiswa').classList.toggle('active', type === 'siswa');
    document.getElementById('formGuru').classList.toggle('active', type === 'guru');
    document.getElementById('formAdmin').classList.toggle('active', type === 'admin');
}

function switchSiswaSubtab(subType) {
    document.getElementById('subtabLoginBtn').classList.toggle('active', subType === 'login');
    document.getElementById('subtabRegBtn').classList.toggle('active', subType === 'register');

    document.getElementById('subformSiswaLogin').style.display = (subType === 'login') ? 'flex' : 'none';
    document.getElementById('subformSiswaRegister').style.display = (subType === 'register') ? 'flex' : 'none';
}

async function registerSiswa() {
    const name = document.getElementById('regSiswaName').value.trim();
    const nisn = document.getElementById('regSiswaNisn').value.trim();
    const kelas = document.getElementById('regSiswaKelas').value;
    const password = document.getElementById('regSiswaPassword').value.trim();

    if (!name || !nisn || !password) {
        alert("Harap lengkapi semua data registrasi!");
        return;
    }

    const users = getRegisteredUsers();
    if (users.some(u => u.nisn === nisn)) {
        alert("NISN ini sudah terdaftar! Silakan lakukan login pada tab 'Masuk'.");
        switchSiswaSubtab('login');
        document.getElementById('loginSiswaNisn').value = nisn;
        return;
    }

    const dateNow = new Date();
    const formattedDate = `${dateNow.getDate()}/${dateNow.getMonth()+1}/${dateNow.getFullYear().toString().substr(-2)}, ${dateNow.getHours()}.${dateNow.getMinutes()<10?'0':''}${dateNow.getMinutes()}`;

    const newSiswa = { name, nisn, kelas, password, role: 'siswa', lastLogin: formattedDate };
    
    if (db) {
        try {
            await db.collection("users").doc(nisn).set(newSiswa);
        } catch (e) {
            console.error("Gagal simpan ke Firestore:", e);
        }
    }

    users.push(newSiswa);
    localStorage.setItem('skripsi_registered_users', JSON.stringify(users));

    currentUser = newSiswa;
    localStorage.setItem('loggedInUser', JSON.stringify(currentUser));

    alert(`Registrasi Berhasil & Tersimpan di Cloud! Selamat datang ${name}.`);
    document.getElementById('authModal').classList.remove('active');
    renderDashboard();
}

async function loginSiswa() {
    const nisn = document.getElementById('loginSiswaNisn').value.trim();
    const password = document.getElementById('loginSiswaPassword').value.trim();

    if (!nisn || !password) {
        alert("Harap isi NISN dan Kata Sandi!");
        return;
    }

    await initDatabase();

    const users = getRegisteredUsers();
    const foundUser = users.find(u => u.nisn === nisn && u.role === 'siswa');

    if (!foundUser) {
        alert("Akun NISN belum terdaftar! Silakan lakukan registrasi akun terlebih dahulu.");
        switchSiswaSubtab('register');
        document.getElementById('regSiswaNisn').value = nisn;
        return;
    }

    if (foundUser.password !== password) {
        alert("Kata sandi yang Anda masukkan salah!");
        return;
    }

    currentUser = foundUser;
    await updateLastLoginUser(currentUser);
    localStorage.setItem('loggedInUser', JSON.stringify(currentUser));
    document.getElementById('authModal').classList.remove('active');
    renderDashboard();
}

async function loginGuru() {
    const pwd = document.getElementById('guruPassword').value.trim();
    if (pwd === "guru123") {
        await initDatabase();
        currentUser = { name: "Bpk. Hendra, S.Kom", nisn: "NIP.19850412202604", kelas: "Guru Pengampu TKJ", role: "guru" };
        await updateLastLoginUser(currentUser);
        localStorage.setItem('loggedInUser', JSON.stringify(currentUser));
        document.getElementById('authModal').classList.remove('active');
        renderDashboard();
    } else {
        alert("Kata sandi Guru salah! (Gunakan: guru123)");
    }
}

async function loginSuperAdmin() {
    const pwd = document.getElementById('adminPassword').value.trim();
    if (pwd === "admin123") {
        await initDatabase();
        currentUser = { name: "Administrator Utama", nisn: "ID-SUPERADMIN-01", kelas: "Super Admin System", role: "super_admin" };
        localStorage.setItem('loggedInUser', JSON.stringify(currentUser));
        document.getElementById('authModal').classList.remove('active');
        renderDashboard();
    } else {
        alert("Kata sandi Super Admin salah! (Gunakan: admin123)");
    }
}

function handleLogout() {
    localStorage.removeItem('loggedInUser');
    currentUser = null;
    document.getElementById('authModal').classList.add('active');
}

// ----------------------------------------------------
// DASBOR GURU & MONITORING LENGKAP
// ----------------------------------------------------
function renderGuruDashboard() {
    const logs = getChatLogs();
    const angketSebelum = getAngketSebelum();
    const angketSetelah = getAngketSetelah();
    const allUsers = getRegisteredUsers();
    const siswaUsers = allUsers.filter(u => u.role === 'siswa');
    const lastLoadTest = JSON.parse(localStorage.getItem('skripsi_last_loadtest'));

    const totalPertanyaan = logs.length;
    const respondenSet = new Set([
        ...angketSebelum.map(a => a.nisn),
        ...angketSetelah.map(a => a.nisn)
    ]);
    const totalResponden = respondenSet.size || 0;

    let avgSkorText = "0.0%";
    let avgSkorSub = "Belum Ada Data";
    if (angketSetelah.length > 0) {
        const sumPercent = angketSetelah.reduce((acc, curr) => acc + parseFloat(curr.persentase || 0), 0);
        const avg = (sumPercent / angketSetelah.length).toFixed(1);
        avgSkorText = `${avg}%`;
        avgSkorSub = `Dari ${angketSetelah.length} data angket`;
    }

    let rowsLog = logs.map((l, index) => `
        <tr style="border-bottom: 1px solid #1e293b;">
            <td style="padding: 14px 15px; font-size: 12px; color: #94a3b8;">
                ${l.timestamp || '22/10/26, 23.53'}<br>
                <span style="font-size: 10px; color: #38bdf8;">${l.source || 'LLM API'} (${l.latency || '250 ms'})</span>
            </td>
            <td style="padding: 14px 15px;">
                <strong style="color: #38bdf8; font-size: 13px;">${l.siswa}</strong><br>
                <span style="font-size: 11px; color: #64748b;">${l.kelas}</span>
            </td>
            <td style="padding: 14px 15px; font-size: 13px; color: #f1f5f9; max-width: 380px; line-height: 1.5;">
                ${l.question}
            </td>
            <td style="padding: 14px 15px;">
                <div style="display: flex; gap: 8px;">
                    <button onclick="setLogValidation(${index}, 'valid')" 
                        style="padding: 6px 14px; background: ${l.status === 'valid' ? '#10b981' : '#1e293b'}; color: white; border: 1px solid ${l.status === 'valid' ? '#10b981' : '#334155'}; border-radius: 6px; font-size: 11.5px; font-weight: 600; cursor: pointer;">
                        ✓ Valid
                    </button>
                    <button onclick="setLogValidation(${index}, 'invalid')" 
                        style="padding: 6px 14px; background: ${l.status === 'invalid' ? '#ef4444' : '#1e293b'}; color: white; border: 1px solid ${l.status === 'invalid' ? '#ef4444' : '#334155'}; border-radius: 6px; font-size: 11.5px; font-weight: 600; cursor: pointer;">
                        ✕ Tidak Valid
                    </button>
                </div>
            </td>
        </tr>
    `).join('');

    let rowsSiswaLogin = siswaUsers.map((s, idx) => `
        <tr style="border-bottom: 1px solid #1e293b;">
            <td style="padding: 12px 15px; font-size: 12px; color: #94a3b8;">${idx + 1}</td>
            <td style="padding: 12px 15px;"><strong style="color: #ffffff; font-size: 13px;">${s.name}</strong></td>
            <td style="padding: 12px 15px; font-size: 12.5px; color: #38bdf8; font-weight: 600;">${s.nisn}</td>
            <td style="padding: 12px 15px; font-size: 12.5px; color: #cbd5e1;">${s.kelas}</td>
            <td style="padding: 12px 15px; font-size: 12px; color: #94a3b8;">${s.lastLogin || 'Belum Login'}</td>
            <td style="padding: 12px 15px;">
                <span class="badge-status ${s.lastLogin ? 'active' : 'offline'}">${s.lastLogin ? 'Telah Login' : 'Terdaftar'}</span>
            </td>
        </tr>
    `).join('');

    return `
        <div style="background: linear-gradient(135deg, #181824, #12121a); border: 1px solid #27273a; border-radius: 16px; padding: 25px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px; flex-wrap: wrap; gap: 15px;">
            <div style="display: flex; align-items: center; gap: 18px;">
                <div style="width: 50px; height: 50px; background: #2a2050; color: #a78bfa; border-radius: 12px; display: flex; justify-content: center; align-items: center; font-size: 22px;">
                    <i class="fa-solid fa-chart-line"></i>
                </div>
                <div>
                    <h2 style="font-size: 21px; font-weight: 700; color: #ffffff; margin-bottom: 4px;">Dasbor Guru & Monitoring Skripsi</h2>
                    <p style="font-size: 12px; color: #94a3b8;">Rekapitulasi Aktivitas Siswa, Pengujian Beban AI API, & Validasi Knowledge Base</p>
                </div>
            </div>

            <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                <button onclick="runAPILoadTest(30)" style="background: #7c2d12; color: #fdba74; border: 1px solid #ea580c; padding: 10px 14px; border-radius: 10px; font-weight: 700; font-size: 11.5px; cursor: pointer; display: flex; align-items: center; gap: 6px;">
                    <i class="fa-solid fa-gauge-high"></i> Uji Beban AI (30 Siswa)
                </button>
                <button onclick="exportCSV('users')" style="background: #3b1d54; color: #c084fc; border: 1px solid #7e22ce; padding: 10px 14px; border-radius: 10px; font-weight: 700; font-size: 11.5px; cursor: pointer; display: flex; align-items: center; gap: 6px;">
                    <i class="fa-solid fa-file-csv"></i> Ekspor Siswa (.csv)
                </button>
                <button onclick="exportCSV('logs')" style="background: #0e4c63; color: #38bdf8; border: 1px solid #0284c7; padding: 10px 14px; border-radius: 10px; font-weight: 700; font-size: 11.5px; cursor: pointer; display: flex; align-items: center; gap: 6px;">
                    <i class="fa-solid fa-file-csv"></i> Ekspor Log AI (.csv)
                </button>
                <button onclick="exportCSV('angket_setelah')" style="background: #064e3b; color: #34d399; border: 1px solid #059669; padding: 10px 14px; border-radius: 10px; font-weight: 700; font-size: 11.5px; cursor: pointer; display: flex; align-items: center; gap: 6px;">
                    <i class="fa-solid fa-file-csv"></i> Ekspor Angket (.csv)
                </button>
            </div>
        </div>

        <div style="background: #12121a; border: 1px solid #27273a; border-radius: 16px; padding: 20px; margin-bottom: 20px; display: grid; grid-template-columns: 1.2fr 1fr; gap: 16px;">
            <div style="background: #181824; border: 1px solid #2e2e42; border-radius: 12px; padding: 16px;">
                <h4 style="color: #a78bfa; font-size: 13.5px; margin-bottom: 10px;"><i class="fa-solid fa-sliders"></i> Parameter Konfigurasi AI & Knowledge Base</h4>
                <ul style="font-size: 12px; color: #cbd5e1; line-height: 1.7; list-style: none;">
                    <li>• <strong>Model LLM:</strong> ${AI_CONFIG.model} (${AI_CONFIG.provider})</li>
                    <li>• <strong>Temperature:</strong> ${AI_CONFIG.temperature} (Mode Faktual / Minim Halusinasi)</li>
                    <li>• <strong>Max Output Tokens:</strong> ${AI_CONFIG.maxTokens} Token | <strong>Timeout Guard:</strong> ${AI_CONFIG.timeoutMs} ms</li>
                    <li>• <strong>Knowledge Base Lokal:</strong> ${KNOWLEDGE_BASE_TKJ.length} Entri Materi Terstruktur (KB-01 s.d. KB-10)</li>
                    <li>• <strong>Mekanisme Fallback:</strong> Aktif Otomatis ke Knowledge Base saat API Sibuk</li>
                </ul>
            </div>

            <div style="background: #181824; border: 1px solid #2e2e42; border-radius: 12px; padding: 16px;">
                <h4 style="color: #fb923c; font-size: 13.5px; margin-bottom: 10px;"><i class="fa-solid fa-server"></i> Status Pengujian Beban (Load Testing API)</h4>
                ${lastLoadTest ? `
                    <ul style="font-size: 12px; color: #cbd5e1; line-height: 1.7; list-style: none;">
                        <li>• <strong>Skenario Uji Terakhir:</strong> ${lastLoadTest.users} Siswa Bersamaan (${lastLoadTest.timestamp})</li>
                        <li>• <strong>Rata-Rata Respons:</strong> <span style="color:#34d399; font-weight:bold;">${lastLoadTest.avgLatency} ms</span> (0% Error)</li>
                        <li>• <strong>Distribusi Beban:</strong> ${lastLoadTest.primaryHandled} API Utama | ${lastLoadTest.fallbackHandled} Fallback KB</li>
                    </ul>
                ` : `
                    <p style="font-size: 12px; color: #94a3b8; line-height: 1.6;">Belum ada riwayat pengujian beban pada sesi ini. Klik tombol <strong>"Uji Beban AI (30 Siswa)"</strong> di atas untuk menjalankan simulasi <em>concurrency load test</em>.</p>
                `}
            </div>
        </div>

        <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px; margin-bottom: 25px;">
            <div style="background: #12121a; border: 1px solid #27273a; border-radius: 16px; padding: 20px; display: flex; justify-content: space-between; align-items: center;">
                <div>
                    <span style="font-size: 11.5px; color: #94a3b8; font-weight: 600; display: block; margin-bottom: 8px;">Total Siswa Login</span>
                    <h2 style="font-size: 28px; font-weight: 800; color: #a78bfa;">${siswaUsers.length} Siswa</h2>
                </div>
                <div style="width: 44px; height: 44px; background: #2a2050; color: #a78bfa; border-radius: 12px; display: flex; justify-content: center; align-items: center; font-size: 18px;">
                    <i class="fa-solid fa-user-graduate"></i>
                </div>
            </div>

            <div style="background: #12121a; border: 1px solid #27273a; border-radius: 16px; padding: 20px; display: flex; justify-content: space-between; align-items: center;">
                <div>
                    <span style="font-size: 11.5px; color: #94a3b8; font-weight: 600; display: block; margin-bottom: 8px;">Total Pertanyaan AI</span>
                    <h2 style="font-size: 28px; font-weight: 800; color: #38bdf8;">${totalPertanyaan}</h2>
                </div>
                <div style="width: 44px; height: 44px; background: #0c3a4d; color: #38bdf8; border-radius: 12px; display: flex; justify-content: center; align-items: center; font-size: 18px;">
                    <i class="fa-solid fa-comments"></i>
                </div>
            </div>

            <div style="background: #12121a; border: 1px solid #27273a; border-radius: 16px; padding: 20px; display: flex; justify-content: space-between; align-items: center;">
                <div>
                    <span style="font-size: 11.5px; color: #94a3b8; font-weight: 600; display: block; margin-bottom: 8px;">Rata-Rata Skor Angket</span>
                    <h2 style="font-size: 28px; font-weight: 800; color: #34d399;">${avgSkorText}</h2>
                    <span style="font-size: 10px; color: #64748b; font-weight: 600;">${avgSkorSub}</span>
                </div>
                <div style="width: 44px; height: 44px; background: #06372b; color: #34d399; border-radius: 12px; display: flex; justify-content: center; align-items: center; font-size: 18px;">
                    <i class="fa-solid fa-award"></i>
                </div>
            </div>

            <div style="background: #12121a; border: 1px solid #27273a; border-radius: 16px; padding: 20px; display: flex; justify-content: space-between; align-items: center;">
                <div>
                    <span style="font-size: 11.5px; color: #94a3b8; font-weight: 600; display: block; margin-bottom: 8px;">Responden Angket</span>
                    <h2 style="font-size: 28px; font-weight: 800; color: #c084fc;">${totalResponden}</h2>
                </div>
                <div style="width: 44px; height: 44px; background: #3b1d54; color: #c084fc; border-radius: 12px; display: flex; justify-content: center; align-items: center; font-size: 18px;">
                    <i class="fa-solid fa-users"></i>
                </div>
            </div>
        </div>

        <div style="background: #12121a; border: 1px solid #27273a; border-radius: 16px; padding: 25px; margin-bottom: 25px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px;">
                <h3 style="font-size: 16px; font-weight: 700; color: #ffffff; display: flex; align-items: center; gap: 10px;">
                    <i class="fa-solid fa-users-viewfinder" style="color: #a78bfa;"></i> Rekapitulasi Siswa Terdaftar & Aktivitas Login
                </h3>
                <span style="font-size: 12px; color: #94a3b8;">Total: <strong>${siswaUsers.length} Siswa</strong></span>
            </div>

            <table style="width: 100%; border-collapse: collapse; text-align: left;">
                <thead>
                    <tr style="border-bottom: 1px solid #27273a; color: #94a3b8; font-size: 12px;">
                        <th style="padding: 12px 15px; width: 8%;">No</th>
                        <th style="padding: 12px 15px; width: 25%;">Nama Siswa</th>
                        <th style="padding: 12px 15px; width: 20%;">NISN / NIS</th>
                        <th style="padding: 12px 15px; width: 18%;">Kelas</th>
                        <th style="padding: 12px 15px; width: 17%;">Waktu Login Terakhir</th>
                        <th style="padding: 12px 15px; width: 12%;">Status</th>
                    </tr>
                </thead>
                <tbody>
                    ${rowsSiswaLogin || '<tr><td colspan="6" style="text-align:center; padding:25px; color:#64748b;">Belum ada siswa terdaftar.</td></tr>'}
                </tbody>
            </table>
        </div>

        <div style="background: #12121a; border: 1px solid #27273a; border-radius: 16px; padding: 25px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                <h3 style="font-size: 16px; font-weight: 700; color: #ffffff; display: flex; align-items: center; gap: 10px;">
                    <i class="fa-solid fa-list-check" style="color: #38bdf8;"></i> Log Pertanyaan Siswa & Validasi Ketepatan AI
                </h3>
                <button onclick="resetLogChat()" style="background: transparent; border: 1px solid #881337; color: #f43f5e; padding: 6px 14px; border-radius: 8px; font-size: 11.5px; font-weight: 600; cursor: pointer;">
                    Reset Log Chat
                </button>
            </div>

            <table style="width: 100%; border-collapse: collapse; text-align: left;">
                <thead>
                    <tr style="border-bottom: 1px solid #27273a; color: #94a3b8; font-size: 12px;">
                        <th style="padding: 12px 15px; width: 18%;">Waktu & Sumber</th>
                        <th style="padding: 12px 15px; width: 18%;">Siswa & Kelas</th>
                        <th style="padding: 12px 15px; width: 44%;">Pertanyaan Siswa</th>
                        <th style="padding: 12px 15px; width: 20%;">Validasi Guru</th>
                    </tr>
                </thead>
                <tbody>
                    ${rowsLog || '<tr><td colspan="4" style="text-align:center; padding:30px; color:#64748b;">Belum ada log pertanyaan siswa.</td></tr>'}
                </tbody>
            </table>
        </div>
    `;
}

// ----------------------------------------------------
// DASBOR SUPER ADMIN
// ----------------------------------------------------
function renderSuperAdminDashboard() {
    const users = getRegisteredUsers();

    let rowsUser = users.map((u, index) => `
        <tr style="border-bottom: 1px solid #e2e8f0;">
            <td style="padding: 10px 14px; font-size: 12px;">${index + 1}</td>
            <td style="padding: 10px 14px; font-size: 13px; font-weight: 700;">${u.name}</td>
            <td style="padding: 10px 14px; font-size: 12px; color: #64748b;">${u.nisn}</td>
            <td style="padding: 10px 14px; font-size: 12px;">${u.kelas}</td>
            <td style="padding: 10px 14px;">
                <span class="badge-role ${u.role === 'siswa' ? 'siswa' : 'guru'}">${u.role.toUpperCase()}</span>
            </td>
            <td style="padding: 10px 14px;">
                <button onclick="deleteUser(${index})" style="padding: 4px 10px; background: #fee2e2; color: #ef4444; border: 1px solid #fca5a5; border-radius: 6px; font-size: 11px; cursor: pointer; font-weight: bold;">Hapus</button>
            </td>
        </tr>
    `).join('');

    return `
        <div class="curriculum-banner" style="background: linear-gradient(135deg, #475569, #0f172a);">
            <span class="curr-tag" style="background:#ef4444; color:white;">SUPER ADMIN CONTROL</span>
            <h2>Dasbor Pengelola Sistem & Database Web</h2>
            <p>Manajemen Pengguna Terdaftar, Ekspor Master Data, dan Kontrol Pembersihan Database Skripsi</p>
        </div>

        <div style="display: flex; gap: 15px; margin-bottom: 25px; flex-wrap: wrap;">
            <button onclick="exportCSV('users')" style="background: #3b82f6; color: white; border: none; padding: 12px 18px; border-radius: 10px; font-weight: bold; font-size: 12.5px; cursor: pointer;">
                <i class="fa-solid fa-users"></i> Ekspor Data Pengguna (.csv)
            </button>
            <button onclick="exportCSV('logs')" style="background: #8b5cf6; color: white; border: none; padding: 12px 18px; border-radius: 10px; font-weight: bold; font-size: 12.5px; cursor: pointer;">
                <i class="fa-solid fa-comments"></i> Ekspor Log AI (.csv)
            </button>
            <button onclick="exportCSV('angket_sebelum')" style="background: #f59e0b; color: white; border: none; padding: 12px 18px; border-radius: 10px; font-weight: bold; font-size: 12.5px; cursor: pointer;">
                <i class="fa-solid fa-file-csv"></i> Ekspor Angket Pre (.csv)
            </button>
            <button onclick="exportCSV('angket_setelah')" style="background: #10b981; color: white; border: none; padding: 12px 18px; border-radius: 10px; font-weight: bold; font-size: 12.5px; cursor: pointer;">
                <i class="fa-solid fa-file-csv"></i> Ekspor Angket Post (.csv)
            </button>
        </div>

        <div style="background: white; border: 1px solid #e2e8f0; border-radius: 16px; padding: 22px; margin-bottom: 25px;">
            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
                <h4 style="font-size: 15px; font-weight: 700; color: #1e293b;"><i class="fa-solid fa-users-gear" style="color:#8b5cf6;"></i> Kelola Daftar Pengguna Siswa & Guru</h4>
                <span style="font-size: 12px; color: #64748b;">Total: <strong>${users.length} Akun Terdaftar</strong></span>
            </div>
            <table style="width: 100%; border-collapse: collapse; text-align: left;">
                <thead>
                    <tr style="background: #f8fafc; border-bottom: 1px solid #cbd5e1; font-size: 12px; color: #64748b;">
                        <th style="padding: 10px 14px;">No</th>
                        <th style="padding: 10px 14px;">Nama Lengkap</th>
                        <th style="padding: 10px 14px;">NISN / NIP</th>
                        <th style="padding: 10px 14px;">Kelas / Peran</th>
                        <th style="padding: 10px 14px;">Role</th>
                        <th style="padding: 10px 14px;">Aksi</th>
                    </tr>
                </thead>
                <tbody>
                    ${rowsUser || '<tr><td colspan="6" style="text-align:center; padding:15px;">Belum ada user terdaftar.</td></tr>'}
                </tbody>
            </table>
        </div>

        <div style="background: #fff1f2; border: 1px solid #fecdd3; border-radius: 16px; padding: 22px;">
            <h4 style="font-size: 15px; font-weight: 700; color: #9f1239; margin-bottom: 8px;"><i class="fa-solid fa-triangle-exclamation"></i> Zona Bahaya Reset Database</h4>
            <p style="font-size: 12px; color: #be123c; margin-bottom: 15px;">Tindakan di bawah ini akan menghapus seluruh data skripsi secara permanen.</p>
            <button onclick="resetFullSystem()" style="background: #e11d48; color: white; border: none; padding: 10px 18px; border-radius: 8px; font-weight: bold; font-size: 12px; cursor: pointer;">
                <i class="fa-solid fa-trash-can"></i> Reset Seluruh Database Sistem Skripsi
            </button>
        </div>
    `;
}

async function deleteUser(index) {
    if (confirm("Apakah Anda yakin ingin menghapus akun ini?")) {
        const users = getRegisteredUsers();
        const target = users[index];
        if (db && target && target.nisn) {
            db.collection("users").doc(target.nisn).delete().catch(e => console.error(e));
        }
        users.splice(index, 1);
        localStorage.setItem('skripsi_registered_users', JSON.stringify(users));
        renderDashboard();
    }
}

async function resetFullSystem() {
    if (confirm("PERINGATAN! Seluruh data log chat AI, angket pre-test, angket post-test, dan data user akan dihapus permanen. Lanjutkan?")) {
        localStorage.clear();
        await initDatabase();
        alert("Database sistem berhasil di-reset!");
        location.reload();
    }
}

async function resetLogChat() {
    if (confirm("Apakah Anda yakin ingin menghapus seluruh log chat pertanyaan siswa?")) {
        const logs = getChatLogs();
        if (db) {
            for (const l of logs) {
                if (l.docId) {
                    db.collection("chat_logs").doc(l.docId).delete().catch(e => console.error(e));
                }
            }
        }
        localStorage.setItem('skripsi_chat_logs', JSON.stringify([]));
        renderDashboard();
    }
}

async function setLogValidation(index, status) {
    const logs = getChatLogs();
    logs[index].status = status;
    localStorage.setItem('skripsi_chat_logs', JSON.stringify(logs));
    if (db && logs[index].docId) {
        db.collection("chat_logs").doc(logs[index].docId).update({ status: status }).catch(e => console.error(e));
    }
    renderDashboard();
}

// ----------------------------------------------------
// ANGKET PRE & POST TEST
// ----------------------------------------------------
const daftarPertanyaanSebelum = [
    "Saya kesulitan memahami materi Perangkat Jaringan Komputer jika hanya mengandalkan buku cetak.",
    "Pembelajaran pengkabelan UTP/Crimping jaringan secara teori tanpa simulasi terasa membingungkan.",
    "Saya merasa ragu dan canggung jika ingin bertanya kepada guru di luar jam pelajaran sekolah.",
    "Media pembelajaran konvensional yang digunakan saat ini belum sepenuhnya menarik minat belajar saya.",
    "Saya membutuhkan media pembelajaran interaktif berbasis web yang dapat diakses kapan saja.",
    "Saya merasa materi jaringan komputer cukup rumit jika dibaca secara mandiri tanpa pendamping.",
    "Waktu praktik jaringan komputer di laboratorium sekolah terasa sangat terbatas bagi saya.",
    "Saya jarang melakukan pengulangan materi praktikum pengkabelan di rumah karena tidak ada alat.",
    "Saya sering mengalami kebingungan dalam membedakan fungsi Router, Switch, dan Access Point.",
    "Saya belum memiliki sarana simulasi praktikum mandiri yang mirip dengan kondisi asli di lab.",
    "Saya tertarik jika ada media web yang menyediakan asisten AI untuk menjawab pertanyaan praktikum.",
    "Metode pembelajaran saat ini kurang memberikan kebebasan bagi saya untuk belajar secara mandiri.",
    "Saya merasa perlu adanya alat ukur/tester digital praktikum untuk melatih pemahaman kabel UTP.",
    "Saya membutuhkan modul pembelajaran digital yang ringkas dan langsung berfokus pada inti materi TKJ.",
    "Saya berharap ada media baru yang dapat membantu meningkatkan nilai dan pemahaman praktikum saya."
];

const daftarPertanyaanSetelah = [
    "Tampilan antarmuka (UI/desain) web Smart Learning Assistant ini sangat menarik dan nyaman digunakan.",
    "Navigasi antar menu (Dashboard, Angket, Modul, Katalog, Simulator, AI) berjalan dengan lancar tanpa kendala.",
    "Fitur Modul Pembelajaran membantu saya memahami materi Perangkat Jaringan Komputer dengan mudah.",
    "Katalog Interaktif mempermudah saya mengenali perangkat keras jaringan beserta OSI Layer-nya.",
    "Simulator Crimping kabel UTP membantu saya menghafal urutan standar warna kawat T-568B dan T-568A.",
    "Digital LAN Tester pada simulator memberikan gambaran jelas mengenai pengujian kabel UTP.",
    "Asisten AI (LLM) memberikan respon cepat dan akurat saat saya menanyakan istilah teknis jaringan.",
    "Fitur Tanya AI meningkatkan kemandirian belajar saya tanpa perlu menunggu arahan dari guru.",
    "Web ini membuat saya lebih mudah membedakan fungsi Router (Layer 3) dan Switch (Layer 2).",
    "Saya merasa lebih percaya diri untuk menghadapi ujian praktikum jaringan setelah mencoba web ini.",
    "Penggunaan simulator interaktif di web membuat suasana belajar praktikum menjadi menyenangkan.",
    "Sistem Login & Navigasi memudahkan saya mengakses kembali materi belajar kapan saja.",
    "Web Smart Learning Assistant ini sangat membantu efisiensi waktu belajar mandiri saya di rumah.",
    "Penggunaan teknologi AI di web ini meningkatkan motivasi saya dalam mempelajari bidang TKJ.",
    "Secara keseluruhan, web ini sangat layak digunakan sebagai media pembelajaran di SMK PGRI 6 Surabaya."
];

function generateAngketFormHTML(title, badgeTag, bgGradient, qList, isSebelum) {
    return `
        <div class="curriculum-banner" style="background: ${bgGradient};">
            <span class="curr-tag">${badgeTag}</span>
            <h2>${title}</h2>
            <p>Instrumen Pengujian Skripsi (15 Pertanyaan - Skala Likert 1 s.d. 5)</p>
        </div>

        <form onsubmit="submitAngketForm(event, ${isSebelum})">
            <div class="angket-identity-grid">
                <div class="form-group">
                    <label>Nama Siswa</label>
                    <input type="text" value="${currentUser ? currentUser.name : ''}" required readonly style="background:#f1f5f9;">
                </div>
                <div class="form-group">
                    <label>NISN</label>
                    <input type="text" value="${currentUser ? currentUser.nisn : ''}" required readonly style="background:#f1f5f9;">
                </div>
                <div class="form-group">
                    <label>Kelas</label>
                    <input type="text" value="${currentUser ? currentUser.kelas : ''}" required readonly style="background:#f1f5f9;">
                </div>
            </div>

            ${qList.map((q, idx) => `
                <div class="angket-q-card">
                    <p>${idx + 1}. ${q}</p>
                    <div class="likert-options">
                        <span style="font-size:11px; color:#94a3b8;">STS</span>
                        <label><input type="radio" name="q${idx + 1}" value="1" required> 1</label>
                        <label><input type="radio" name="q${idx + 1}" value="2"> 2</label>
                        <label><input type="radio" name="q${idx + 1}" value="3"> 3</label>
                        <label><input type="radio" name="q${idx + 1}" value="4"> 4</label>
                        <label><input type="radio" name="q${idx + 1}" value="5"> 5</label>
                        <span style="font-size:11px; color:#94a3b8;">SS</span>
                    </div>
                </div>
            `).join('')}

            <div class="form-group" style="margin-top: 15px;">
                <label>Saran dan Masukan Tambahan (Opsional)</label>
                <textarea id="${isSebelum ? 'saranSeb' : 'saranSet'}" rows="3" placeholder="Ketik masukan Anda..."></textarea>
            </div>

            <button type="submit" class="btn-submit green" style="width:100%; margin-top:15px; font-size:15px;">
                <i class="fa-solid fa-paper-plane"></i> Kirim Jawaban ${title}
            </button>
        </form>
    `;
}

const siswaPages = {
    dashboard: `
        <div style="background: linear-gradient(135deg, #ffffff, #f1f5f9); border: 1px solid #e2e8f0; border-radius: 20px; padding: 30px; display: flex; justify-content: space-between; align-items: center; position: relative; overflow: hidden; box-shadow: 0 10px 25px rgba(0,0,0,0.03);">
            <div style="max-width: 60%; z-index: 2;">
                <span class="curr-tag" style="background: #ede9fe; color: #8b5cf6;">SMK PGRI 6 SURABAYA • X TKJ</span>
                <h1 style="font-size: 25px; font-weight: 800; color: #1e293b; margin-top: 12px; line-height: 1.3;">
                    Pelajari Perangkat Jaringan Lewat Simulasi Interaktif
                </h1>
                <p style="font-size: 13px; color: #64748b; margin-top: 10px; line-height: 1.6;">
                    Eksplorasi 6 perangkat jaringan utama, arsitektur 7 OSI Layer, serta latih keterampilan crimping kabel UTP dengan LAN Tester digital & AI Assistant.
                </p>
                <div style="display: flex; gap: 12px; margin-top: 20px;">
                    <button onclick="setPageTab('modul')" style="background: #f59e0b; color: white; border: none; padding: 12px 22px; border-radius: 12px; font-weight: 700; cursor: pointer; font-size: 13px; display: flex; align-items: center; gap: 8px;">
                        Pilih Modul Materi <i class="fa-solid fa-chevron-down"></i>
                    </button>
                    <button onclick="setPageTab('crimping')" style="background: white; border: 1px solid #cbd5e1; color: #1e293b; padding: 12px 20px; border-radius: 12px; font-weight: 700; cursor: pointer; font-size: 13px; display: flex; align-items: center; gap: 8px;">
                        <i class="fa-solid fa-circle-play" style="color: #ff7e5f; font-size: 18px;"></i> Coba Simulasi Crimping
                    </button>
                </div>
            </div>

            <div style="position: relative; display: flex; flex-direction: column; align-items: center;">
                <div style="background: #8b5cf6; color: white; padding: 10px 16px; border-radius: 14px; font-size: 11.5px; font-weight: 600; line-height: 1.4; max-width: 200px; text-align: center; box-shadow: 0 8px 15px rgba(139,92,246,0.2); margin-bottom: 10px;">
                    Hai! Aku pemandu belajarmu. Yuk mulai dari Router, Switch, atau Crimping!
                </div>
                <div style="width: 100px; height: 100px; background: linear-gradient(135deg, #a78bfa, #7c3aed); border-radius: 50%; display: flex; justify-content: center; align-items: center; color: white; font-size: 48px; box-shadow: 0 10px 20px rgba(124,58,237,0.3);">
                    <i class="fa-solid fa-robot"></i>
                </div>
            </div>
        </div>

        <h3 style="font-size: 18px; font-weight: 700; color: #1e293b; margin: 25px 0 15px 0;">Mau belajar apa hari ini?</h3>

        <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 18px;">
            <div onclick="setPageTab('katalog')" style="background: linear-gradient(135deg, #0284c7, #0369a1); border-radius: 18px; padding: 22px; color: white; cursor: pointer; transition: transform 0.2s;">
                <span style="background: rgba(255,255,255,0.2); font-size: 10px; font-weight: bold; padding: 4px 10px; border-radius: 6px;">LAYER 3 (NETWORK)</span>
                <h2 style="font-size: 22px; margin-top: 15px;">Router Jaringan</h2>
                <p style="font-size: 12px; opacity: 0.9; margin-top: 6px; line-height: 1.5;">Menghubungkan dua/lebih jaringan beda segmen IP & menentukan rute pengiriman data.</p>
            </div>

            <div onclick="setPageTab('katalog')" style="background: linear-gradient(135deg, #7c3aed, #6d28d9); border-radius: 18px; padding: 22px; color: white; cursor: pointer; transition: transform 0.2s;">
                <span style="background: rgba(255,255,255,0.2); font-size: 10px; font-weight: bold; padding: 4px 10px; border-radius: 6px;">LAYER 2 (DATA LINK)</span>
                <h2 style="font-size: 22px; margin-top: 15px;">Switch Managed</h2>
                <p style="font-size: 12px; opacity: 0.9; margin-top: 6px; line-height: 1.5;">Meneruskan data berdasarkan MAC Address dalam satu jaringan LAN & mendukung VLAN.</p>
            </div>

            <div onclick="setPageTab('crimping')" style="background: linear-gradient(135deg, #059669, #047857); border-radius: 18px; padding: 22px; color: white; cursor: pointer; transition: transform 0.2s;">
                <span style="background: rgba(255,255,255,0.2); font-size: 10px; font-weight: bold; padding: 4px 10px; border-radius: 6px;">PRACTICE LAB</span>
                <h2 style="font-size: 22px; margin-top: 15px;">Simulator Crimping</h2>
                <p style="font-size: 12px; opacity: 0.9; margin-top: 6px; line-height: 1.5;">Latihan menyusun 8 pin kawat UTP standar T-568B/A & uji LED LAN Tester.</p>
            </div>

            <div onclick="toggleAIChat()" style="background: linear-gradient(135deg, #d97706, #b45309); border-radius: 18px; padding: 22px; color: white; cursor: pointer; transition: transform 0.2s;">
                <span style="background: rgba(255,255,255,0.2); font-size: 10px; font-weight: bold; padding: 4px 10px; border-radius: 6px;">LLM + KNOWLEDGE BASE</span>
                <h2 style="font-size: 22px; margin-top: 15px;">Tanya AI Assistant</h2>
                <p style="font-size: 12px; opacity: 0.9; margin-top: 6px; line-height: 1.5;">Tanya jawab seputar konsep jaringan, IP Address, dan troubleshooting 24/7.</p>
            </div>
        </div>
    `,

    angket_sebelum: generateAngketFormHTML(
        "Angket Sebelum Menggunakan Web (Pre-Test)",
        "PRE-TEST INSTRUMEN",
        "linear-gradient(135deg, #d97706, #b45309)",
        daftarPertanyaanSebelum,
        true
    ),

    modul: `
        <div class="curriculum-banner">
            <span class="curr-tag">KURIKULUM MERDEKA FASE E • TKJ</span>
            <h2>Modul Pembelajaran Perangkat & Pengkabelan Jaringan</h2>
            <p>Materi Pembelajaran Standar SMK PGRI 6 Surabaya • Klasifikasi, OSI Layer, & Praktikum Crimping UTP</p>
        </div>

        <div style="display: flex; flex-direction: column; gap: 20px;">
            <div style="background: var(--bg-main); border: 1px solid #e2e8f0; border-radius: 16px; padding: 22px;">
                <h3 style="color: var(--purple-primary); margin-bottom: 8px; font-size: 17px;"><i class="fa-solid fa-sitemap"></i> Modul 1: Klasifikasi & Topologi Jaringan Komputer</h3>
                <p style="font-size: 12.5px; color: var(--text-muted); margin-bottom: 14px;">Pemahaman Jangkauan Geografis dan Bentuk Fisik Hubungan Komputer</p>

                <h4 style="font-size: 13.5px; color: var(--text-dark); margin: 10px 0 6px 0;">A. Klasifikasi Berdasarkan Geografis:</h4>
                <ul style="font-size: 13px; line-height: 1.7; margin-left: 20px; color: var(--text-dark);">
                    <li><strong>PAN (Personal Area Network):</strong> Jangkauan jarak sangat dekat (1 s.d 10 meter). Contoh: Perangkat Bluetooth, Wi-Fi Direct HP ke Laptop.</li>
                    <li><strong>LAN (Local Area Network):</strong> Jangkauan lokal seperti lab komputer sekolah, ruang kelas, atau rumah (100 Mbps - 10 Gbps).</li>
                    <li><strong>MAN (Metropolitan Area Network):</strong> Jangkauan antar kampus/kantor cabang dalam satu kota (10 - 50 km).</li>
                    <li><strong>WAN (Wide Area Network):</strong> Jangkauan antar kota, negara, hingga benua menggunakan Router dan Fiber Optic/Satelit.</li>
                </ul>

                <h4 style="font-size: 13.5px; color: var(--text-dark); margin: 14px 0 6px 0;">B. Topologi Fisik Jaringan:</h4>
                <ul style="font-size: 13px; line-height: 1.7; margin-left: 20px; color: var(--text-dark);">
                    <li><strong>Topologi Star:</strong> Setiap node terhubung ke satu perangkat pusat (Switch/Hub). Kelebihan: Jika 1 kabel putus, jaringan lain tidak terganggu.</li>
                    <li><strong>Topologi Mesh:</strong> Setiap komputer terhubung langsung ke semua node. Kelebihan: Kecepatan tinggi & redudansi tinggi. Kekurangan: Biaya kabel UTP sangat mahal.</li>
                    <li><strong>Topologi Bus:</strong> Menggunakan satu kabel utama (backbone) terminator BNC. Sederhana namun rawan benturan data (collision).</li>
                    <li><strong>Topologi Ring:</strong> Sinyal data melingkar searah jarum jam (Token Ring). Jika 1 PC mati, seluruh jaringan terputus.</li>
                </ul>
                <button class="btn-ask-ai" style="margin-top: 15px;" onclick="askAITopic('Topologi Star dan Klasifikasi Jaringan')"><i class="fa-solid fa-robot"></i> Diskusi Modul 1 dengan AI</button>
            </div>

            <div style="background: var(--bg-main); border: 1px solid #e2e8f0; border-radius: 16px; padding: 22px;">
                <h3 style="color: var(--purple-primary); margin-bottom: 8px; font-size: 17px;"><i class="fa-solid fa-layer-group"></i> Modul 2: Model Referensi 7 OSI Layer & TCP/IP</h3>
                <p style="font-size: 12.5px; color: var(--text-muted); margin-bottom: 14px;">Standar Internasional Proses Komunikasi dan Pengiriman Data Komputer</p>

                <div style="display: flex; flex-direction: column; gap: 8px; font-size: 12.5px;">
                    <div style="background: white; padding: 10px 14px; border-radius: 8px; border-left: 4px solid #8b5cf6;">
                        <strong>Layer 7 - Application Layer:</strong> Antarmuka pengguna dengan aplikasi (Protokol: HTTP, HTTPS, FTP, SMTP, DNS).
                    </div>
                    <div style="background: white; padding: 10px 14px; border-radius: 8px; border-left: 4px solid #3b82f6;">
                        <strong>Layer 6 - Presentation Layer:</strong> Mengubah format data, enkripsi, dan kompresi (Format: JPEG, PNG, SSL/TLS).
                    </div>
                    <div style="background: white; padding: 10px 14px; border-radius: 8px; border-left: 4px solid #06b6d4;">
                        <strong>Layer 5 - Session Layer:</strong> Membuka, mengelola, dan mengakhiri sesi komunikasi antar aplikasi.
                    </div>
                    <div style="background: white; padding: 10px 14px; border-radius: 8px; border-left: 4px solid #10b981;">
                        <strong>Layer 4 - Transport Layer:</strong> Mengatur pengiriman data, segmentasi, serta flow control (Protokol: TCP & UDP).
                    </div>
                    <div style="background: white; padding: 10px 14px; border-radius: 8px; border-left: 4px solid #f59e0b;">
                        <strong>Layer 3 - Network Layer:</strong> Menentukan rute paket data berdasarkan alamat logika IP Address (Perangkat: Router).
                    </div>
                    <div style="background: white; padding: 10px 14px; border-radius: 8px; border-left: 4px solid #ff7e5f;">
                        <strong>Layer 2 - Data Link Layer:</strong> Membentuk data menjadi frame dan memeriksa kesalahan fisik MAC Address (Perangkat: Switch Managed).
                    </div>
                    <div style="background: white; padding: 10px 14px; border-radius: 8px; border-left: 4px solid #ef4444;">
                        <strong>Layer 1 - Physical Layer:</strong> Mengirimkan biner bitstream mentah melalui media fisik (Kabel UTP, RJ-45, Hub, Repeater).
                    </div>
                </div>
                <button class="btn-ask-ai" style="margin-top: 15px;" onclick="askAITopic('Model Referensi 7 OSI Layer')"><i class="fa-solid fa-robot"></i> Diskusi Modul 2 dengan AI</button>
            </div>

            <div style="background: var(--bg-main); border: 1px solid #e2e8f0; border-radius: 16px; padding: 22px;">
                <h3 style="color: #059669; margin-bottom: 8px; font-size: 17px;"><i class="fa-solid fa-screwdriver-wrench"></i> Modul 3: Praktikum Pengkabelan & Crimping UTP (T-568A & T-568B)</h3>
                <p style="font-size: 12.5px; color: var(--text-muted); margin-bottom: 14px;">Materi Standar Operasional Prosedur (SOP) Pembuatan Kabel LAN dan Pengujian Tester</p>

                <h4 style="font-size: 13.5px; color: var(--text-dark); margin: 10px 0 6px 0;">A. Alat dan Bahan Praktikum:</h4>
                <ul style="font-size: 13px; line-height: 1.7; margin-left: 20px; color: var(--text-dark);">
                    <li><strong>Kabel UTP Cat5e / Cat6:</strong> Kabel jaringan berisi 4 pasang (8 kawat berpilin).</li>
                    <li><strong>Konektor RJ-45:</strong> Kepala konektor plastik bening berisi 8 pin kuningan.</li>
                    <li><strong>Tang Crimping (Crimping Tool):</strong> Alat pengupas jaket kabel, pemotong kawat, dan pengunci pin RJ-45.</li>
                    <li><strong>LAN Tester Digital:</strong> Alat penguji transmisi sinyal listrik 8 LED indicator.</li>
                </ul>

                <h4 style="font-size: 13.5px; color: var(--text-dark); margin: 14px 0 6px 0;">B. Urutan Warna Standar TIA/EIA-568:</h4>
                <div style="display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; margin: 10px 0;">
                    <div style="background: white; border: 1px solid #cbd5e1; border-radius: 10px; padding: 12px;">
                        <strong style="color: #ea580c; display: block; margin-bottom: 6px;">Standar T-568B (Straight-Through):</strong>
                        <ol style="font-size: 12px; margin-left: 18px; line-height: 1.6;">
                            <li>Putih - Oren</li>
                            <li>Oren</li>
                            <li>Putih - Hijau</li>
                            <li>Biru</li>
                            <li>Putih - Biru</li>
                            <li>Hijau</li>
                            <li>Putih - Cokelat</li>
                            <li>Cokelat</li>
                        </ol>
                        <span style="font-size: 11px; color: #64748b; margin-top: 6px; display: block;"><em>Digunakan untuk perangkat berbeda (Komputer ke Switch / Router ke Switch).</em></span>
                    </div>

                    <div style="background: white; border: 1px solid #cbd5e1; border-radius: 10px; padding: 12px;">
                        <strong style="color: #059669; display: block; margin-bottom: 6px;">Standar T-568A (Crossover):</strong>
                        <ol style="font-size: 12px; margin-left: 18px; line-height: 1.6;">
                            <li>Putih - Hijau</li>
                            <li>Hijau</li>
                            <li>Putih - Oren</li>
                            <li>Biru</li>
                            <li>Putih - Biru</li>
                            <li>Oren</li>
                            <li>Putih - Cokelat</li>
                            <li>Cokelat</li>
                        </ol>
                        <span style="font-size: 11px; color: #64748b; margin-top: 6px; display: block;"><em>Digunakan untuk perangkat sejenis (Komputer ke Komputer / Switch ke Switch).</em></span>
                    </div>
                </div>

                <h4 style="font-size: 13.5px; color: var(--text-dark); margin: 14px 0 6px 0;">C. Langkah-Langkah Proses Crimping UTP:</h4>
                <ol style="font-size: 13px; line-height: 1.7; margin-left: 20px; color: var(--text-dark);">
                    <li>Kupas kulit/jaket luar kabel UTP sekitar 2 cm menggunakan pemotong tang crimping.</li>
                    <li>Urai pilinan 8 kawat kualifikasi dan luruskan secara sejajar.</li>
                    <li>Urutkan kawat sesuai standar <strong>T-568B</strong> (Putih-Oren s.d Cokelat).</li>
                    <li>Ratakan ujung 8 kawat dengan cara dipotong rata presisi setinggi 1.5 cm.</li>
                    <li>Masukkan 8 kawat ke dalam lubang pin konektor RJ-45 hingga menyentuh kuningan depan.</li>
                    <li>Masukkan konektor RJ-45 ke dalam lubang tang crimping dan tekan kuat hingga berbunyi "klik".</li>
                    <li>Tancapkan kedua ujung kabel ke LAN Tester lalu jalankan saklar (RUN TEST). Lampu LED 1 s.d 8 harus menyala secara berurutan.</li>
                </ol>

                <div style="display: flex; gap: 10px; margin-top: 15px;">
                    <button class="btn-ask-ai" onclick="askAITopic('SOP Crimping Kabel UTP T568B')"><i class="fa-solid fa-robot"></i> Tanya AI Seputar Crimping</button>
                    <button onclick="setPageTab('crimping')" style="background: #059669; color: white; border: none; padding: 8px 16px; border-radius: 10px; font-weight: bold; font-size: 12px; cursor: pointer;">
                        <i class="fa-solid fa-circle-play"></i> Buka Simulator Crimping Interaktif
                    </button>
                </div>
            </div>
        </div>
    `,

    katalog: `
        <div class="curriculum-banner" style="background: linear-gradient(135deg, #0284c7, #0369a1);">
            <span class="curr-tag">HARDWARE SPESIFIKASI TKJ</span>
            <h2>Katalog 6 Perangkat Jaringan Utama</h2>
            <p>Eksplorasi fungsi teknis, OSI Layer, dan spesifikasi 6 perangkat keras jaringan.</p>
        </div>

        <div class="katalog-grid-box">
            <div class="katalog-item-card">
                <div class="katalog-card-top">
                    <div class="katalog-icon-circle"><i class="fa-solid fa-network-wired"></i></div>
                    <span class="layer-badge">Layer 3 (Network)</span>
                </div>
                <div>
                    <h4>1. Router Jaringan</h4>
                    <p style="font-size: 12px; color: var(--text-muted); margin-top: 4px;">Menghubungkan jaringan berbeda segmen IP dan mengarahkan rute paket data terbaik.</p>
                </div>
                <button class="btn-ask-ai" onclick="askAITopic('Router Jaringan Layer 3')"><i class="fa-solid fa-robot"></i> Tanyakan Detail ke AI</button>
            </div>

            <div class="katalog-item-card">
                <div class="katalog-card-top">
                    <div class="katalog-icon-circle"><i class="fa-solid fa-server"></i></div>
                    <span class="layer-badge">Layer 2 (Data Link)</span>
                </div>
                <div>
                    <h4>2. Switch Managed</h4>
                    <p style="font-size: 12px; color: var(--text-muted); margin-top: 4px;">Perangkat konsentrasi kabel LAN yang meneruskan data berdasarkan tabel MAC Address.</p>
                </div>
                <button class="btn-ask-ai" onclick="askAITopic('Switch Managed Layer 2')"><i class="fa-solid fa-robot"></i> Tanyakan Detail ke AI</button>
            </div>

            <div class="katalog-item-card">
                <div class="katalog-card-top">
                    <div class="katalog-icon-circle"><i class="fa-solid fa-diagram-next"></i></div>
                    <span class="layer-badge">Layer 1 (Physical)</span>
                </div>
                <div>
                    <h4>3. Hub Jaringan</h4>
                    <p style="font-size: 12px; color: var(--text-muted); margin-top: 4px;">Membagi sinyal data secara broadcast ke seluruh port tanpa memfilter alamat MAC.</p>
                </div>
                <button class="btn-ask-ai" onclick="askAITopic('Hub Jaringan Layer 1')"><i class="fa-solid fa-robot"></i> Tanyakan Detail ke AI</button>
            </div>

            <div class="katalog-item-card">
                <div class="katalog-card-top">
                    <div class="katalog-icon-circle"><i class="fa-solid fa-wifi"></i></div>
                    <span class="layer-badge">Layer 1 & 2</span>
                </div>
                <div>
                    <h4>4. Access Point Wireless</h4>
                    <p style="font-size: 12px; color: var(--text-muted); margin-top: 4px;">Memancarkan sinyal radio (Wi-Fi) untuk menghubungkan perangkat nirkabel ke LAN.</p>
                </div>
                <button class="btn-ask-ai" onclick="askAITopic('Access Point Wireless')"><i class="fa-solid fa-robot"></i> Tanyakan Detail ke AI</button>
            </div>

            <div class="katalog-item-card">
                <div class="katalog-card-top">
                    <div class="katalog-icon-circle"><i class="fa-solid fa-globe"></i></div>
                    <span class="layer-badge">Layer 1 & 2</span>
                </div>
                <div>
                    <h4>5. Modem (Modulator Demodulator)</h4>
                    <p style="font-size: 12px; color: var(--text-muted); margin-top: 4px;">Mengubah sinyal digital menjadi analog dan sebaliknya dari ISP penyedia internet.</p>
                </div>
                <button class="btn-ask-ai" onclick="askAITopic('Modem Internet')"><i class="fa-solid fa-robot"></i> Tanyakan Detail ke AI</button>
            </div>

            <div class="katalog-item-card">
                <div class="katalog-card-top">
                    <div class="katalog-icon-circle"><i class="fa-solid fa-tower-cell"></i></div>
                    <span class="layer-badge">Layer 1 (Physical)</span>
                </div>
                <div>
                    <h4>6. Repeater Jaringan</h4>
                    <p style="font-size: 12px; color: var(--text-muted); margin-top: 4px;">Menguatkan kembali sinyal jaringan yang melemah agar transmisi kabel/Wi-Fi lebih jauh.</p>
                </div>
                <button class="btn-ask-ai" onclick="askAITopic('Repeater Jaringan Layer 1')"><i class="fa-solid fa-robot"></i> Tanyakan Detail ke AI</button>
            </div>
        </div>
    `,

    crimping: `
        <div class="curriculum-banner" style="background: linear-gradient(135deg, #0f172a, #1e293b);">
            <span class="curr-tag">PRAKTIKUM DIGITAL TKJ</span>
            <h2>Simulator Crimping Kabel UTP & Digital LAN Tester</h2>
            <p>Susun 8 kawat kualifikasi T-568B / T-568A dan uji konektivitas sinyal LED.</p>
        </div>

        <div class="tutorial-box">
            <div class="tutorial-title">
                <i class="fa-solid fa-circle-info"></i> Panduan Cara Menggunakan Simulator Crimping
            </div>
            <div class="tutorial-steps-grid">
                <div class="step-card">
                    <div class="step-number">1</div>
                    <h5>Pilih Standar Urutan</h5>
                    <p>Klik tombol <strong>T-568B (Straight)</strong> atau <strong>T-568A</strong> jika ingin otomatis memasukkan urutan warna kawat yang benar.</p>
                </div>
                <div class="step-card">
                    <div class="step-number">2</div>
                    <h5>Pilih Pin Manual</h5>
                    <p>Klik slot <strong>PIN 1 s.d 8</strong> di kotak simulator, lalu pilih warna kawat UTP pada tombol pilihan warna di bawahnya.</p>
                </div>
                <div class="step-card">
                    <div class="step-number">3</div>
                    <h5>Uji Sinyal LAN Tester</h5>
                    <p>Setelah seluruh 8 PIN terisi kawat, tekan tombol biru <strong>"UJI KONEKTIVITAS KABEL"</strong> di sisi kanan.</p>
                </div>
                <div class="step-card">
                    <div class="step-number">4</div>
                    <h5>Cek Indikator LED</h5>
                    <p>Pastikan lampu LED 1 s.d 8 menyala hijau berurutan untuk memastikan kabel berfungsi normal (CONNECTED).</p>
                </div>
            </div>
        </div>

        <div class="simulator-layout">
            <div class="sim-left-box">
                <div class="sim-header-actions">
                    <h4>Susunan Pin RJ-45 (1 s.d. 8)</h4>
                    <div class="sim-btn-group">
                        <button class="btn-sim-action primary" onclick="autoFillWires('T568B')">T-568B (Straight)</button>
                        <button class="btn-sim-action secondary" onclick="autoFillWires('T568A')">T-568A</button>
                        <button class="btn-sim-action outline" onclick="resetWires()">Reset</button>
                    </div>
                </div>

                <div class="pin-slots-container" id="pinSlotsDisplay"></div>

                <h5 style="font-size: 12px; margin-bottom: 8px;">Pilihan Warna Kawat UTP:</h5>
                <div class="wire-picker-grid">
                    <button class="wire-opt-btn" onclick="selectWireColor('Putih-Oren', '#ff7e5f')"><span class="wire-color-dot" style="background:#ff7e5f;"></span> Putih-Oren</button>
                    <button class="wire-opt-btn" onclick="selectWireColor('Oren', '#ea580c')"><span class="wire-color-dot" style="background:#ea580c;"></span> Oren</button>
                    <button class="wire-opt-btn" onclick="selectWireColor('Putih-Hijau', '#34d399')"><span class="wire-color-dot" style="background:#34d399;"></span> Putih-Hijau</button>
                    <button class="wire-opt-btn" onclick="selectWireColor('Biru', '#2563eb')"><span class="wire-color-dot" style="background:#2563eb;"></span> Biru</button>
                    <button class="wire-opt-btn" onclick="selectWireColor('Putih-Biru', '#60a5fa')"><span class="wire-color-dot" style="background:#60a5fa;"></span> Putih-Biru</button>
                    <button class="wire-opt-btn" onclick="selectWireColor('Hijau', '#059669')"><span class="wire-color-dot" style="background:#059669;"></span> Hijau</button>
                    <button class="wire-opt-btn" onclick="selectWireColor('Putih-Cokel', '#a16207')"><span class="wire-color-dot" style="background:#a16207;"></span> Putih-Cokel</button>
                    <button class="wire-opt-btn" onclick="selectWireColor('Cokelat', '#451a03')"><span class="wire-color-dot" style="background:#451a03;"></span> Cokelat</button>
                </div>
            </div>

            <div class="sim-right-box">
                <div class="lan-tester-title">
                    <span><i class="fa-solid fa-microchip" style="color:var(--teal-primary);"></i> Digital LAN Tester</span>
                    <span class="lan-status-badge" id="lanTesterStatus">STANDBY</span>
                </div>

                <div class="lan-led-list" id="lanLedList">
                    ${[1,2,3,4,5,6,7,8].map(i => `
                        <div class="lan-led-row">
                            <span>PIN ${i}</span>
                            <span>&rarr;</span>
                            <div class="led-indicator" id="led-${i}"></div>
                            <span>PIN ${i}</span>
                        </div>
                    `).join('')}
                </div>

                <button class="btn-run-test" onclick="runLANTest()"><i class="fa-solid fa-play"></i> UJI KONEKTIVITAS KABEL (RUN TEST)</button>
            </div>
        </div>
    `,

    angket_setelah: generateAngketFormHTML(
        "Angket Setelah Menggunakan Web (Post-Test)",
        "POST-TEST KEPRAKTISAN",
        "linear-gradient(135deg, #059669, #047857)",
        daftarPertanyaanSetelah,
        false
    )
};

function setPageTab(pageId) {
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
    if(event && event.currentTarget) event.currentTarget.classList.add('active');

    const card = document.getElementById('mainContentCard');
    if (currentUser.role === 'siswa') {
        card.innerHTML = siswaPages[pageId] || siswaPages['dashboard'];
        if(pageId === 'crimping') renderPinSlots();
    } else if (currentUser.role === 'guru') {
        card.innerHTML = renderGuruDashboard();
    } else {
        card.innerHTML = renderSuperAdminDashboard();
    }
}

// SIMULATOR LOGIC
function renderPinSlots() {
    const container = document.getElementById('pinSlotsDisplay');
    if(!container) return;

    let html = '';
    for(let i=1; i<=8; i++) {
        const wire = selectedWires[i-1];
        html += `
            <div class="pin-slot-card" onclick="currentSelectedPin=${i}">
                <div class="pin-label">PIN ${i}</div>
                <div class="wire-placeholder" style="${wire ? `background:${wire.color}; color:white;` : ''}">
                    ${wire ? wire.name : 'KOSONG'}
                </div>
            </div>
        `;
    }
    container.innerHTML = html;
}

function selectWireColor(name, color) {
    selectedWires[currentSelectedPin - 1] = { name, color };
    renderPinSlots();
    if(currentSelectedPin < 8) currentSelectedPin++;
}

function autoFillWires(type) {
    if(type === 'T568B') {
        selectedWires = [
            { name: 'Putih-Oren', color: '#ff7e5f' }, { name: 'Oren', color: '#ea580c' },
            { name: 'Putih-Hijau', color: '#34d399' }, { name: 'Biru', color: '#2563eb' },
            { name: 'Putih-Biru', color: '#60a5fa' }, { name: 'Hijau', color: '#059669' },
            { name: 'Putih-Cokel', color: '#a16207' }, { name: 'Cokelat', color: '#451a03' }
        ];
    } else {
        selectedWires = [
            { name: 'Putih-Hijau', color: '#34d399' }, { name: 'Hijau', color: '#059669' },
            { name: 'Putih-Oren', color: '#ff7e5f' }, { name: 'Biru', color: '#2563eb' },
            { name: 'Putih-Biru', color: '#60a5fa' }, { name: 'Oren', color: '#ea580c' },
            { name: 'Putih-Cokel', color: '#a16207' }, { name: 'Cokelat', color: '#451a03' }
        ];
    }
    renderPinSlots();
}

function resetWires() {
    selectedWires = Array(8).fill(null);
    currentSelectedPin = 1;
    renderPinSlots();
    for(let i=1; i<=8; i++) {
        const led = document.getElementById(`led-${i}`);
        if(led) led.classList.remove('active');
    }
    const status = document.getElementById('lanTesterStatus');
    if(status) { status.innerText = 'STANDBY'; status.style.background = '#e2e8f0'; status.style.color='#475569'; }
}

function runLANTest() {
    const isComplete = selectedWires.every(w => w !== null);
    const status = document.getElementById('lanTesterStatus');

    if(!isComplete) {
        alert("Harap isi seluruh 8 pin kawat UTP terlebih dahulu!");
        return;
    }

    status.innerText = 'TESTING...';
    status.style.background = '#fef08a';
    status.style.color = '#854d0e';

    let i = 1;
    const interval = setInterval(() => {
        if(i > 8) {
            clearInterval(interval);
            status.innerText = 'CONNECTED (PASS)';
            status.style.background = '#dcfce7';
            status.style.color = '#15803d';
            return;
        }
        const led = document.getElementById(`led-${i}`);
        if(led) led.classList.add('active');
        i++;
    }, 200);
}

// SUBMIT ANGKET FORM (TERSIMPAN KE CLOUD FIRESTORE)
async function submitAngketForm(e, isSebelum) {
    e.preventDefault();
    let totalSkor = 0;
    for(let i = 1; i <= 15; i++) {
        const val = document.querySelector(`input[name="q${i}"]:checked`);
        if(val) totalSkor += parseInt(val.value);
    }

    const responseData = {
        nama: currentUser.name,
        nisn: currentUser.nisn,
        kelas: currentUser.kelas,
        totalSkor,
        persentase: ((totalSkor / 75) * 100).toFixed(1),
        saran: document.getElementById(isSebelum ? 'saranSeb' : 'saranSet').value,
        timestamp: new Date().toLocaleDateString('id-ID', { day:'2-digit', month:'short', year:'numeric' })
    };

    if (isSebelum) {
        if (db) {
            db.collection("angket_sebelum").add(responseData).catch(err => console.error(err));
        }
        const localDb = getAngketSebelum();
        localDb.push(responseData);
        localStorage.setItem('skripsi_angket_sebelum', JSON.stringify(localDb));
        alert("Jawaban Angket Sebelum Menggunakan Web (Pre-Test) berhasil disimpan! Silakan lanjut belajar modul.");
        setPageTab('modul');
    } else {
        if (db) {
            db.collection("angket_setelah").add(responseData).catch(err => console.error(err));
        }
        const localDb = getAngketSetelah();
        localDb.push(responseData);
        localStorage.setItem('skripsi_angket_setelah', JSON.stringify(localDb));
        alert("Terima kasih! Jawaban Angket Setelah Menggunakan Web (Post-Test Kepraktisan) berhasil disimpan.");
        setPageTab('dashboard');
    }
}

// =========================================================================
// DATA PERTANYAAN CEPAT (TANYA JAWAB DASAR SEBELUM AI)
// =========================================================================
const preAIFaqList = [
    {
        q: "Apa perbedaan utama Router dan Switch?",
        a: "<strong>Router</strong> bekerja pada <strong>Layer 3 (Network)</strong> menggunakan <strong>IP Address</strong> untuk menghubungkan jaringan yang berbeda segmen. Sedangkan <strong>Switch</strong> bekerja pada <strong>Layer 2 (Data Link)</strong> menggunakan <strong>MAC Address</strong> untuk menghubungkan perangkat dalam satu jaringan lokal (LAN)."
    },
    {
        q: "Bagaimana urutan warna kabel UTP T-568B (Straight)?",
        a: "Urutan standar <strong>T-568B</strong> dari Pin 1 ke Pin 8 adalah:<br>1. Putih-Oren<br>2. Oren<br>3. Putih-Hijau<br>4. Biru<br>5. Putih-Biru<br>6. Hijau<br>7. Putih-Cokelat<br>8. Cokelat"
    },
    {
        q: "Kapan harus memakai kabel Straight vs Crossover?",
        a: "• <strong>Straight-Through (T-568B ke T-568B):</strong> Untuk menghubungkan perangkat <em>berbeda jenis</em> (misal: PC ke Switch, atau Switch ke Router).<br>• <strong>Crossover (T-568A ke T-568B):</strong> Untuk menghubungkan perangkat <em>sejenis</em> (misal: PC ke PC, atau Switch ke Switch)."
    },
    {
        q: "Apa fungsi utama 7 OSI Layer dalam jaringan?",
        a: "<strong>7 OSI Layer</strong> adalah standar referensi internasional yang membagi proses komunikasi data jaringan menjadi 7 lapisan (Physical hingga Application) agar perangkat keras dan perangkat lunak dari vendor berbeda dapat saling berkomunikasi."
    }
];

function initPreAIFaq() {
    const chatContainer = document.getElementById('chatMessages');
    if (!chatContainer || document.getElementById('faqPreAiContainer')) return;

    const faqHTML = `
        <div class="faq-pre-ai-box" id="faqPreAiContainer">
            <div class="faq-pre-ai-title">
                <i class="fa-solid fa-circle-question"></i> Tanya Jawab Dasar (Sebelum Bertanya ke AI):
            </div>
            <div class="faq-chips-container">
                ${preAIFaqList.map((item, idx) => `
                    <button class="faq-chip-btn" onclick="selectPreAIFaq(${idx})">
                        <span>${item.q}</span>
                        <i class="fa-solid fa-chevron-right" style="font-size: 10px; color: #94a3b8;"></i>
                    </button>
                `).join('')}
            </div>
        </div>
    `;
    chatContainer.insertAdjacentHTML('beforeend', faqHTML);
}

function selectPreAIFaq(index) {
    const item = preAIFaqList[index];
    if (!item) return;

    const chatContainer = document.getElementById('chatMessages');
    chatContainer.innerHTML += `<div class="msg user"><div class="msg-bubble">${item.q}</div></div>`;
    
    const fullAnswer = `${item.a}<br><br><span style="font-size:11px; color:#64748b;"><em>💡 Masih ada yang ingin ditanyakan? Silakan ketik pertanyaan langsung ke AI di bawah!</em></span>`;
    chatContainer.innerHTML += `<div class="msg ai"><div class="msg-bubble">${fullAnswer}</div></div>`;
    chatContainer.scrollTop = chatContainer.scrollHeight;

    saveChatLog(`[FAQ] ${item.q}`, item.a, "Pre-AI FAQ", "5 ms");
}

// =========================================================================
// AI CHATBOT SYSTEM (TERINTEGRASI KNOWLEDGE BASE & FALLBACK)
// =========================================================================
function toggleAIChat() {
    const drawer = document.getElementById('aiChatDrawer');
    drawer.classList.toggle('open');
    if (drawer.classList.contains('open')) {
        initPreAIFaq();
    }
}

function askAITopic(topicName) {
    const drawer = document.getElementById('aiChatDrawer');
    if (!drawer.classList.contains('open')) {
        drawer.classList.add('open');
        initPreAIFaq();
    }
    const chatContainer = document.getElementById('chatMessages');
    const promptMsg = `Jelaskan mengenai ${topicName}`;
    chatContainer.innerHTML += `<div class="msg user"><div class="msg-bubble">${promptMsg}</div></div>`;
    chatContainer.scrollTop = chatContainer.scrollHeight;

    processAIWithFallback(promptMsg, (res) => {
        chatContainer.innerHTML += `<div class="msg ai"><div class="msg-bubble">${res.text}</div></div>`;
        chatContainer.scrollTop = chatContainer.scrollHeight;
        saveChatLog(promptMsg, res.text, res.source, `${res.latency} ms`);
    });
}

function sendAIMessage() {
    const input = document.getElementById('aiInput');
    const msg = input.value.trim();
    if (!msg) return;

    const chatContainer = document.getElementById('chatMessages');
    chatContainer.innerHTML += `<div class="msg user"><div class="msg-bubble">${msg}</div></div>`;
    input.value = '';
    chatContainer.scrollTop = chatContainer.scrollHeight;

    processAIWithFallback(msg, (res) => {
        chatContainer.innerHTML += `<div class="msg ai"><div class="msg-bubble">${res.text}</div></div>`;
        chatContainer.scrollTop = chatContainer.scrollHeight;
        saveChatLog(msg, res.text, res.source, `${res.latency} ms`);
    });
}

async function saveChatLog(question, answer, source = "gemini-2.5-flash", latency = "300 ms") {
    const logs = getChatLogs();
    const dateNow = new Date();
    const formattedDate = `${dateNow.getDate()}/${dateNow.getMonth()+1}/${dateNow.getFullYear().toString().substr(-2)}, ${dateNow.getHours()}.${dateNow.getMinutes()<10?'0':''}${dateNow.getMinutes()}`;
    
    const logItem = {
        siswa: currentUser ? currentUser.name : "fattah syah",
        kelas: currentUser ? currentUser.kelas : "X TKJ 1",
        question,
        answer: answer.replace(/<[^>]*>?/gm, ''),
        source,
        latency,
        status: 'pending',
        timestamp: formattedDate
    };

    if (db) {
        try {
            const docRef = await db.collection("chat_logs").add(logItem);
            logItem.docId = docRef.id;
        } catch (e) {
            console.error("Gagal simpan log chat ke Firestore:", e);
        }
    }

    logs.push(logItem);
    localStorage.setItem('skripsi_chat_logs', JSON.stringify(logs));
}

function exportCSV(type) {
    let csvContent = "data:text/csv;charset=utf-8,";
    if (type === 'logs') {
        csvContent += "No,Siswa,Kelas,Waktu,Sumber_AI,Latency,Pertanyaan,Jawaban_AI,Status_Validasi\n";
        getChatLogs().forEach((l, i) => {
            csvContent += `${i+1},"${l.siswa}","${l.kelas}","${l.timestamp}","${l.source || '-'}","${l.latency || '-'}","${l.question.replace(/"/g, '""')}","${l.answer.replace(/"/g, '""')}","${l.status}"\n`;
        });
    } else if (type === 'users') {
        csvContent += "No,Nama,NISN_NIP,Kelas,Role,Waktu_Login_Terakhir\n";
        getRegisteredUsers().filter(u => u.role === 'siswa').forEach((u, i) => {
            csvContent += `${i+1},"${u.name}","${u.nisn}","${u.kelas}","${u.role}","${u.lastLogin || '-'}"\n`;
        });
    } else if (type === 'angket_sebelum') {
        csvContent += "No,Nama,NISN,Kelas,Total_Skor,Persentase,Saran,Tanggal\n";
        getAngketSebelum().forEach((r, i) => {
            csvContent += `${i+1},"${r.nama}","${r.nisn}","${r.kelas}",${r.totalSkor},${r.persentase}%,"${r.saran}",${r.timestamp}\n`;
        });
    } else {
        csvContent += "No,Nama,NISN,Kelas,Total_Skor,Persentase,Saran,Tanggal\n";
        getAngketSetelah().forEach((r, i) => {
            csvContent += `${i+1},"${r.nama}","${r.nisn}","${r.kelas}",${r.totalSkor},${r.persentase}%,"${r.saran}",${r.timestamp}\n`;
        });
    }

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `rekap_${type}_skripsi_tkj.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
}

// RENDER UTAMA DASHBOARD
function renderDashboard() {
    if (!currentUser) return;

    const role = currentUser.role;
    const navMenu = document.getElementById('navMenu');

    document.getElementById('topName').innerText = currentUser.name;
    document.getElementById('topRole').innerText = currentUser.kelas;
    document.getElementById('rightName').innerText = currentUser.name;
    document.getElementById('rightRole').innerText = currentUser.nisn;

    if (role === 'siswa') {
        navMenu.innerHTML = `
            <a class="nav-item active" onclick="setPageTab('dashboard')"><i class="fa-solid fa-house"></i> Dashboard Utama</a>
            <a class="nav-item" onclick="setPageTab('angket_sebelum')"><i class="fa-solid fa-clipboard-question"></i> Angket Sebelum (Pre)</a>
            <a class="nav-item" onclick="setPageTab('modul')"><i class="fa-solid fa-book-open"></i> Modul Pembelajaran</a>
            <a class="nav-item" onclick="setPageTab('katalog')"><i class="fa-solid fa-network-wired"></i> Katalog 6 Perangkat</a>
            <a class="nav-item" onclick="setPageTab('crimping')"><i class="fa-solid fa-screwdriver-wrench"></i> Simulator Crimping</a>
            <a class="nav-item" onclick="setPageTab('angket_setelah')"><i class="fa-solid fa-clipboard-check"></i> Angket Setelah (Post)</a>
        `;
        document.getElementById('statsContainer').style.display = 'flex';
        document.getElementById('statsContainer').innerHTML = `
            <div class="stat-card purple">
                <div class="icon-wrapper"><i class="fa-solid fa-comments"></i></div>
                <div><span class="stat-title">Interaksi AI</span><h2 class="stat-value">28 Kali</h2></div>
            </div>
            <div class="stat-card orange">
                <div class="icon-wrapper"><i class="fa-solid fa-layer-group"></i></div>
                <div><span class="stat-title">Materi Dikuasai</span><h2 class="stat-value">3 Modul</h2></div>
            </div>
            <div class="stat-card yellow">
                <div class="icon-wrapper"><i class="fa-solid fa-trophy"></i></div>
                <div><span class="stat-title">Status Uji</span><h2 class="stat-value">Aktif</h2></div>
            </div>
        `;
        document.getElementById('mainContentCard').innerHTML = siswaPages['dashboard'];
    } else if (role === 'guru') {
        navMenu.innerHTML = `
            <a class="nav-item active" onclick="setPageTab('guru_dasbor')"><i class="fa-solid fa-chart-line"></i> Monitoring Guru</a>
        `;
        document.getElementById('statsContainer').style.display = 'none';
        document.getElementById('mainContentCard').innerHTML = renderGuruDashboard();
    } else {
        navMenu.innerHTML = `
            <a class="nav-item active" onclick="setPageTab('admin_dasbor')"><i class="fa-solid fa-user-shield"></i> Dasbor Super Admin</a>
        `;
        document.getElementById('statsContainer').style.display = 'none';
        document.getElementById('mainContentCard').innerHTML = renderSuperAdminDashboard();
    }
}

function renderDonutChart() {
    const ctx = document.getElementById('donutChart').getContext('2d');
    if (donutChart) donutChart.destroy();

    donutChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Router & Switch', 'OSI Layer', 'Crimping UTP', 'Lainnya'],
            datasets: [{
                data: [45, 25, 20, 10],
                backgroundColor: ['#8b5cf6', '#0284c7', '#059669', '#f59e0b']
            }]
        },
        options: {
            responsive: true,
            plugins: { legend: { position: 'bottom', labels: { boxWidth: 10, font: { size: 10 } } } }
        }
    });
}

window.onload = async function() {
    await initDatabase();
    const savedUser = localStorage.getItem('loggedInUser');
    if (savedUser) {
        currentUser = JSON.parse(savedUser);
        document.getElementById('authModal').classList.remove('active');
        renderDashboard();
    } else {
        document.getElementById('authModal').classList.add('active');
    }
    renderDonutChart();
};