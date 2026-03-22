
// frontend/assets/app.js

const BASE_URL = 'http://localhost:4000';

async function api(path, options = {}) {
    const res = await fetch(BASE_URL + path, {
        headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
        ...options,
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.ok === false) {
        throw new Error(data.error || 'เกิดข้อผิดพลาดจากเซิร์ฟเวอร์');
    }
    return data;
}

// =========================
// index.html (เข้าสู่ระบบ / สมัครสมาชิก)
// =========================

if (document.title.includes('เข้าสู่ระบบ')) {
    const loginTab = document.getElementById('loginTab');
    const registerTab = document.getElementById('registerTab');
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');

    const loginEmail = document.getElementById('loginEmail');
    const loginPassword = document.getElementById('loginPassword');
    const rememberMe = document.getElementById('rememberMe');

    const loggedInEmail = localStorage.getItem('loggedInEmail');
    if (loggedInEmail) {
        window.location.href = 'rooms.html';
    }

    function showLogin() {
        loginTab.classList.add('active');
        registerTab.classList.remove('active');
        loginForm.classList.add('active');
        registerForm.classList.remove('active');
    }

    function showRegister() {
        registerTab.classList.add('active');
        loginTab.classList.remove('active');
        registerForm.classList.add('active');
        loginForm.classList.remove('active');
    }

    loginTab.addEventListener('click', showLogin);
    registerTab.addEventListener('click', showRegister);

    const rememberEmail = localStorage.getItem('rememberEmail');
    if (rememberEmail) {
        loginEmail.value = rememberEmail;
        rememberMe.checked = true;
    }

    // สมัครสมาชิก
    registerForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = document.getElementById('regUsername').value.trim();
        const email = document.getElementById('regEmail').value.trim().toLowerCase();
        const password = document.getElementById('regPassword').value;
        const confirm = document.getElementById('regConfirmPassword').value;

        if (!username || !email || !password) {
            alert('กรุณากรอกข้อมูลให้ครบ');
            return;
        }
        if (password !== confirm) {
            alert('รหัสผ่านไม่ตรงกัน');
            return;
        }

        try {
            await api('/api/register', {
                method: 'POST',
                body: JSON.stringify({ username, email, password }),
            });
            alert('สมัครสมาชิกสำเร็จ! กรุณาเข้าสู่ระบบ');
            showLogin();
        } catch (err) {
            alert(err.message);
        }
    });

    // เข้าสู่ระบบ
    loginForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = loginEmail.value.trim().toLowerCase();
        const password = loginPassword.value;

        try {
            const data = await api('/api/login', {
                method: 'POST',
                body: JSON.stringify({ email, password }),
            });

            localStorage.setItem('loggedInEmail', data.user.email);
            localStorage.setItem('loggedInUserId', data.user.id);
            if (rememberMe.checked) {
                localStorage.setItem('rememberEmail', data.user.email);
            } else {
                localStorage.removeItem('rememberEmail');
            }

            alert('เข้าสู่ระบบสำเร็จ!');
            window.location.href = 'rooms.html';
        } catch (err) {
            alert(err.message);
        }
    });
}

// =========================
// reset.html (รีเซ็ตรหัสผ่าน)
// =========================

if (document.title.includes('รีเซ็ตรหัสผ่าน')) {
    const resetForm = document.getElementById('resetForm');

    resetForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const email = document.getElementById('resetEmail').value.trim().toLowerCase();
        const newPass = document.getElementById('resetPassword').value;
        const confirm = document.getElementById('resetConfirmPassword').value;

        if (!email || !newPass) {
            alert('กรุณากรอกข้อมูลให้ครบ');
            return;
        }
        if (newPass !== confirm) {
            alert('รหัสผ่านใหม่ไม่ตรงกัน');
            return;
        }

        try {
            await api('/api/reset-password', {
                method: 'POST',
                body: JSON.stringify({ email, newPassword: newPass }),
            });
            alert('รีเซ็ตรหัสผ่านสำเร็จ! กรุณาเข้าสู่ระบบใหม่');
            window.location.href = 'index.html';
        } catch (err) {
            alert(err.message);
        }
    });
}

// =========================
// rooms.html (หน้าเลือก/จองห้องพัก + popup ปฏิทิน)
// =========================

if (document.title.includes('เลือกห้องพัก')) {
    const welcomeUser = document.getElementById('welcomeUser');
    const logoutBtn = document.getElementById('logoutBtn');

    const searchInput = document.getElementById('searchRoomInput');
    const searchBtn = document.getElementById('searchRoomBtn');
    const roomGrid = document.getElementById('roomGrid');

    // popup + input วันที่
    const bookingModal = document.getElementById('bookingModal');
    const selectedRoomText = document.getElementById('selectedRoomText');
    const checkInInput = document.getElementById('checkInDate');
    const checkOutInput = document.getElementById('checkOutDate');
    const confirmBookingBtn = document.getElementById('confirmBookingBtn');
    const cancelBookingBtn = document.getElementById('cancelBookingBtn');

    let selectedRoom = null;

    const loggedInEmail = localStorage.getItem('loggedInEmail');
    if (!loggedInEmail) {
        window.location.href = 'index.html';
    } else if (welcomeUser) {
        welcomeUser.textContent = `สวัสดี, ${loggedInEmail}`;
    }

    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            localStorage.removeItem('loggedInEmail');
            localStorage.removeItem('loggedInUserId');
            window.location.href = 'index.html';
        });
    }

    function openBookingModal(room) {
        selectedRoom = room;
        if (selectedRoomText) {
            selectedRoomText.textContent = `ห้อง ${room.room_number} - ${room.room_type}, ราคา ${Number(room.price_per_night).toFixed(2)} บาท/คืน`;
        }
        if (bookingModal) {
            bookingModal.style.display = 'flex';
        }
        if (checkInInput) checkInInput.value = '';
        if (checkOutInput) checkOutInput.value = '';
    }

    function closeBookingModal() {
        if (bookingModal) {
            bookingModal.style.display = 'none';
        }
        selectedRoom = null;
    }

    function renderRoomsForBooking(rooms) {
        roomGrid.innerHTML = '';
        if (!rooms || rooms.length === 0) {
            roomGrid.innerHTML = '<p>ไม่พบห้องพัก</p>';
            return;
        }

        rooms.forEach((room) => {
            const card = document.createElement('div');
            card.className = 'product-card';

            const img = document.createElement('img');
            img.src = room.image_url
                ? BASE_URL + room.image_url
                : 'https://via.placeholder.com/400x250?text=Room';
            img.alt = room.room_type;

            const body = document.createElement('div');
            body.className = 'product-body';

            const title = document.createElement('div');
            title.className = 'product-title';
            title.textContent = `${room.room_number} - ${room.room_type}`;

            const price = document.createElement('div');
            price.className = 'product-price';
            price.textContent = `${Number(room.price_per_night).toFixed(2)} บาท/คืน`;

            const desc = document.createElement('div');
            desc.className = 'product-desc';
            desc.textContent = room.description || '-';

            const actions = document.createElement('div');
            actions.className = 'product-actions';

            const bookBtn = document.createElement('button');
            bookBtn.textContent = 'จองห้องนี้';
            bookBtn.className = 'btn btn-primary';
            bookBtn.addEventListener('click', () => openBookingModal(room));

            actions.appendChild(bookBtn);

            body.appendChild(title);
            body.appendChild(price);
            body.appendChild(desc);
            body.appendChild(actions);

            card.appendChild(img);
            card.appendChild(body);

            roomGrid.appendChild(card);
        });
    }

    async function loadRoomsForBooking(filter = '') {
        try {
            const query = filter ? `?search=${encodeURIComponent(filter)}` : '';
            const data = await api('/api/rooms' + query);
            renderRoomsForBooking(data.rooms);
        } catch (err) {
            alert(err.message);
        }
    }

    if (confirmBookingBtn) {
        confirmBookingBtn.addEventListener('click', () => {
            if (!selectedRoom) {
                alert('กรุณาเลือกห้องจากด้านบนก่อน');
                return;
            }

            const checkIn = checkInInput.value;
            const checkOut = checkOutInput.value;

            if (!checkIn || !checkOut) {
                alert('กรุณาเลือกวันเช็คอินและเช็คเอาท์');
                return;
            }

            const nights =
                (new Date(checkOut).getTime() - new Date(checkIn).getTime()) /
                (1000 * 60 * 60 * 24);

            if (!nights || nights <= 0) {
                alert('ช่วงวันไม่ถูกต้อง กรุณาเลือกใหม่');
                return;
            }

            const total = nights * Number(selectedRoom.price_per_night);

            const bookingDraft = {
                room_id: selectedRoom.id,
                room_number: selectedRoom.room_number,
                room_type: selectedRoom.room_type,
                check_in_date: checkIn,
                check_out_date: checkOut,
                total_price: total,
            };

            localStorage.setItem('bookingDraft', JSON.stringify(bookingDraft));
            closeBookingModal();

            // ไปหน้าชำระเงินบน origin เดียวกับ frontend
            window.location.href = window.location.origin + '/frontend/payment.html';
        });
    }

    if (cancelBookingBtn) {
        cancelBookingBtn.addEventListener('click', () => {
            closeBookingModal();
        });
    }

    searchBtn.addEventListener('click', () => {
        const text = searchInput.value.trim();
        loadRoomsForBooking(text);
    });

    if (bookingModal) {
        bookingModal.addEventListener('click', (e) => {
            if (e.target === bookingModal) {
                closeBookingModal();
            }
        });
    }

    loadRoomsForBooking();
}

// =========================
// manage-rooms.html (หน้าเพิ่ม/แก้/ลบห้อง)
// =========================

if (document.title.includes('จัดการห้องพัก')) {
    const pin = prompt('กรุณาใส่รหัสสำหรับผู้ดูแลระบบ (4 หลัก):');
    if (pin !== '2549') {
        alert('รหัสไม่ถูกต้อง จะกลับไปหน้าเลือกห้อง');
        window.location.href = 'rooms.html';
    }

    const logoutBtn = document.getElementById('logoutBtn');

    const roomForm = document.getElementById('roomForm');
    const roomIdInput = document.getElementById('roomId');
    const roomNumberInput = document.getElementById('roomNumber');
    const roomTypeInput = document.getElementById('roomType');
    const roomPriceInput = document.getElementById('roomPrice');
    const roomImageInput = document.getElementById('roomImage');
    const roomDescInput = document.getElementById('roomDescription');
    const cancelRoomEditBtn = document.getElementById('cancelRoomEdit');
    const manageRoomGrid = document.getElementById('manageRoomGrid');

    const loggedInEmail = localStorage.getItem('loggedInEmail');
    if (!loggedInEmail) {
        window.location.href = 'index.html';
    }

    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            localStorage.removeItem('loggedInEmail');
            localStorage.removeItem('loggedInUserId');
            window.location.href = 'index.html';
        });
    }

    function resetRoomForm() {
        roomIdInput.value = '';
        roomNumberInput.value = '';
        roomTypeInput.value = '';
        roomPriceInput.value = '';
        roomImageInput.value = '';
        roomDescInput.value = '';
    }

    function renderRoomsForManage(rooms) {
        manageRoomGrid.innerHTML = '';
        if (!rooms || rooms.length === 0) {
            manageRoomGrid.innerHTML = '<p>ยังไม่มีห้องพักในระบบ</p>';
            return;
        }

        rooms.forEach((room) => {
            const card = document.createElement('div');
            card.className = 'product-card';

            const img = document.createElement('img');
            img.src = room.image_url
                ? BASE_URL + room.image_url
                : 'https://via.placeholder.com/400x250?text=Room';
            img.alt = room.room_type;

            const body = document.createElement('div');
            body.className = 'product-body';

            const title = document.createElement('div');
            title.className = 'product-title';
            title.textContent = `${room.room_number} - ${room.room_type}`;

            const price = document.createElement('div');
            price.className = 'product-price';
            price.textContent = `${Number(room.price_per_night).toFixed(2)} บาท/คืน`;

            const desc = document.createElement('div');
            desc.className = 'product-desc';
            desc.textContent = room.description || '-';

            const actions = document.createElement('div');
            actions.className = 'product-actions';

            const editBtn = document.createElement('button');
            editBtn.textContent = 'แก้ไข';
            editBtn.className = 'btn btn-outline';
            editBtn.addEventListener('click', () => startEditRoom(room));

            const delBtn = document.createElement('button');
            delBtn.textContent = 'ลบ';
            delBtn.className = 'btn btn-outline';
            delBtn.addEventListener('click', () => deleteRoom(room.id));

            actions.appendChild(editBtn);
            actions.appendChild(delBtn);

            body.appendChild(title);
            body.appendChild(price);
            body.appendChild(desc);
            body.appendChild(actions);

            card.appendChild(img);
            card.appendChild(body);

            manageRoomGrid.appendChild(card);
        });
    }

    async function loadRoomsForManage() {
        try {
            const data = await api('/api/rooms');
            renderRoomsForManage(data.rooms);
        } catch (err) {
            alert(err.message);
        }
    }

    function startEditRoom(room) {
        roomIdInput.value = room.id;
        roomNumberInput.value = room.room_number;
        roomTypeInput.value = room.room_type;
        roomPriceInput.value = room.price_per_night;
        roomDescInput.value = room.description || '';
    }

    async function deleteRoom(id) {
        if (!confirm('ต้องการลบห้องพักนี้หรือไม่?')) return;
        try {
            await api(`/api/rooms/${id}`, { method: 'DELETE' });
            alert('ลบห้องพักเรียบร้อย');
            await loadRoomsForManage();
        } catch (err) {
            alert(err.message);
        }
    }

    cancelRoomEditBtn.addEventListener('click', (e) => {
        e.preventDefault();
        resetRoomForm();
    });

    roomForm.addEventListener('submit', async (e) => {
        e.preventDefault();

        const id = roomIdInput.value;
        const room_number = roomNumberInput.value.trim();
        const room_type = roomTypeInput.value.trim();
        const price_per_night = parseFloat(roomPriceInput.value);
        const description = roomDescInput.value.trim();
        const imageFile = roomImageInput.files[0];

        if (!room_number || !room_type || isNaN(price_per_night)) {
            alert('กรุณากรอกเลขห้อง ประเภทห้อง และราคาให้ถูกต้อง');
            return;
        }

        try {
            const formData = new FormData();
            formData.append('room_number', room_number);
            formData.append('room_type', room_type);
            formData.append('price_per_night', price_per_night);
            formData.append('description', description);
            if (imageFile) {
                formData.append('image', imageFile);
            }

            let url = '/api/rooms';
            let method = 'POST';
            if (id) {
                url = `/api/rooms/${id}`;
                method = 'PUT';
            }

            const res = await fetch(BASE_URL + url, {
                method,
                body: formData,
            });

            const data = await res.json();
            if (!res.ok || data.ok === false) {
                throw new Error(data.error || 'บันทึกห้องพักไม่สำเร็จ');
            }

            alert('บันทึกห้องพักสำเร็จ');
            resetRoomForm();
            await loadRoomsForManage();
        } catch (err) {
            alert(err.message);
        }
    });

    loadRoomsForManage();
}

// =========================
// payment.html (หน้าชำระเงินจำลอง)
// =========================

if (document.title.includes('ชำระเงิน')) {
    const paymentSummary = document.getElementById('paymentSummary');
    const paymentMethodSelect = document.getElementById('paymentMethod');
    const qrSection = document.getElementById('qrSection');
    const creditSection = document.getElementById('creditSection');
    const paymentForm = document.getElementById('paymentForm');

    const loggedInUserId = localStorage.getItem('loggedInUserId');
    if (!loggedInUserId) {
        // ถ้ายังไม่ได้ล็อกอิน ให้กลับไปหน้าเข้าสู่ระบบ
        window.location.href = window.location.origin + '/frontend/index.html';
        return;
    }

    const bookingDraftStr = localStorage.getItem('bookingDraft');
    if (!bookingDraftStr) {
        paymentSummary.textContent = 'ไม่พบข้อมูลการจอง กรุณาเลือกห้องใหม่อีกครั้ง';
    } else {
        const draft = JSON.parse(bookingDraftStr);
        paymentSummary.textContent = `ห้อง ${draft.room_number} - ${draft.room_type}, เช็คอิน ${draft.check_in_date}, เช็คเอาท์ ${draft.check_out_date}, รวม ${draft.total_price.toFixed(2)} บาท`;
    }

    paymentMethodSelect.addEventListener('change', () => {
        const method = paymentMethodSelect.value;
        if (method === 'qr') {
            qrSection.style.display = 'block';
            creditSection.style.display = 'none';
        } else {
            qrSection.style.display = 'none';
            creditSection.style.display = 'block';
        }
    });

    paymentForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const draftStr = localStorage.getItem('bookingDraft');
        if (!draftStr) {
            alert('ไม่พบข้อมูลการจอง');
            return;
        }
        const draft = JSON.parse(draftStr);
        const payment_method = paymentMethodSelect.value;

        try {
            await api('/api/bookings', {
                method: 'POST',
                body: JSON.stringify({
                    user_id: Number(localStorage.getItem('loggedInUserId')),
                    room_id: draft.room_id,
                    check_in_date: draft.check_in_date,
                    check_out_date: draft.check_out_date,
                    total_price: draft.total_price,
                    payment_method,
                }),
            });

            alert('ชำระเงินและบันทึกการจองสำเร็จ!');
            localStorage.removeItem('bookingDraft');
            window.location.href = 'rooms.html';
        } catch (err) {
            alert(err.message);
        }
    });
}