const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());

app.use(express.static(path.join(__dirname)));

const PORT = process.env.PORT || 5000;
const nowIso = () => new Date().toISOString().replace(/\.\d+Z$/, "Z");

// ==========================================
// IN-MEMORY DATA STORES
// ==========================================

let users = [
  { id: 1, name: "Admin User", email: "admin@kabacan.edu.ph", password: "123", role: "Admin", isActive: true },
  { id: 2, name: "Mr. Reyes", email: "reyes@owner.com", password: "123", role: "BH Owner", isActive: true },
  { id: 3, name: "Maria Santos", email: "maria@usm.edu.ph", password: "123", role: "Student", isActive: true },
  { id: 4, name: "Jeanrez Manager", email: "jeanrez@example.com", password: "123", role: "BH Owner", isActive: true },
  { id: 5, name: "Juan Dela Cruz", email: "juan@usm.edu.ph", password: "123", role: "Student", isActive: true }
];

let houses = [
  {
    id: 1,
    name: "Palm Grove Dorm",
    address: "Rio Grande Street, Poblacion, Kabacan",
    price: 1200,
    total: 10,
    available: 4,
    rating: 4.5,
    type: "Dormitory",
    lat: 7.1082,
    lng: 124.8258, 
    description: "Affordable student lodging near USM",
    house_rules: "No curfew, visitor passes required."
  },
  {
    id: 2,
    name: "Calija Boarding House",
    address: "USM Avenue, Kabacan",
    price: 1800,
    total: 8,
    available: 2,
    rating: 4.8,
    type: "Boarding House",
    lat: 7.1088,
    lng: 124.8298, 
    description: "Quiet stay near USM.",
    house_rules: "10 PM curfew, no pets."
  },
  {
    id: 3,
    name: "USM Corner Residence",
    address: "Villanueva Subdivision, Poblacion, Kabacan",
    price: 2500,
    total: 5,
    available: 1,
    rating: 4.9,
    type: "Apartment",
    lat: 7.1110,
    lng: 124.8262, 
    description: "One-time ride to USM",
    house_rules: "1-month deposit, utilities included."
  }
];

let favorites = [];
let reservations = [];
let notifications = [
  { id: 1, title: "System Ready", message: "Welcome to KabacanStays! Role-based authentication active.", date: nowIso(), read: false }
];

let reviews = [
  { id: 1, house_id: 1, student_name: "Maria Santos", rating: 5, comment: "Very near USM campus, fast wifi!", date: nowIso() }
];

let seq = { i: 1, m: 1, n: 1, r: 1 };
let inquiries = [];
let messages = [];

function addNotification(title, message) {
  notifications.unshift({ id: ++seq.n, title, message, date: nowIso(), read: false });
}

// ==========================================
// AUTHENTICATION API (HANDLES BOTH PATHS)
// ==========================================

const handleLogin = (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required" });
  }

  const user = users.find(u => u.email.toLowerCase() === email.trim().toLowerCase() && u.password === password.trim());

  if (!user) {
    return res.status(401).json({ error: "Invalid email or password" });
  }

  if (!user.isActive) {
    return res.status(403).json({ error: "Account is deactivated" });
  }

  res.json({ message: "Login successful", user });
};

app.post('/auth/login', handleLogin);
app.post('/api/auth/login', handleLogin);

// ==========================================
// REVIEWS & RATINGS API
// ==========================================

app.get('/api/inquiries', (req, res) => res.json(inquiries));

// 2. CREATE NEW INQUIRY & RESERVATION
app.post('/api/inquiries', (req, res) => {
  const { house_id, inquirer_name, inquirer_contact, subject, message } = req.body;
  const house = houses.find(h => h.id == house_id);
  if (!house) return res.status(404).json({ error: "House not found" });

  const newInquiry = { 
    id: ++seq.i, 
    house_id: house.id, 
    house_name: house.name, 
    inquirer_name, 
    inquirer_contact, 
    subject: subject || `Inquiry for ${house.name}`, 
    status: "new", 
    created_at: nowIso(), 
    updated_at: nowIso() 
  };
  inquiries.push(newInquiry);
  messages.push({ id: ++seq.m, inquiry_id: newInquiry.id, sender_role: "inquirer", sender_name: inquirer_name, body: message, created_at: nowIso() });

  const newReservation = {
    id: reservations.length + 1,
    house_id: house.id,
    house_name: house.name,
    student_name: inquirer_name,
    status: "Pending",
    date: nowIso()
  };
  reservations.push(newReservation);

  addNotification("New Inquiry & Reservation", `${inquirer_name} placed a reservation inquiry for ${house.name}`);
  res.status(201).json({ message: "Inquiry and reservation created", inquiry: newInquiry, reservation: newReservation });
});

// 3. GET SINGLE INQUIRY & THREAD MESSAGES
app.get('/api/inquiries/:id', (req, res) => {
  const inquiry = inquiries.find(i => i.id == req.params.id);
  if (!inquiry) return res.status(404).json({ error: "Inquiry not found" });
  res.json({ 
    inquiry, 
    messages: messages.filter(m => m.inquiry_id == inquiry.id) 
  });
});

// 4. POST REPLY MESSAGE FOR CONTINUOUS CHATTING
app.post('/api/inquiries/:id/messages', (req, res) => {
  const inquiryId = Number(req.params.id);
  const { sender_role, sender_name, body } = req.body;

  const inquiry = inquiries.find(i => i.id === inquiryId);
  if (!inquiry) return res.status(404).json({ error: "Inquiry not found" });

  const newMessage = {
    id: ++seq.m,
    inquiry_id: inquiryId,
    sender_role: sender_role || "owner",
    sender_name: sender_name || "BH Owner",
    body,
    created_at: nowIso()
  };

  messages.push(newMessage);
  inquiry.updated_at = nowIso();

  addNotification("New Reply", `${sender_name} replied to inquiry #${inquiryId}`);
  res.status(201).json({ message: "Reply sent", reply: newMessage });
});

// ==========================================
// NOTIFICATIONS API
// ==========================================

app.get('/api/notifications', (req, res) => res.json(notifications));
app.patch('/api/notifications/read-all', (req, res) => {
  notifications.forEach(n => n.read = true);
  res.json({ message: "Marked all as read" });
});

// ==========================================
// HOUSES & ROOMS API
// ==========================================

app.get('/api/houses', (req, res) => res.json(houses));

app.post('/api/houses', (req, res) => {
  const { name, address, price, total, available, type, amenities, house_rules, contact_name, contact_phone, contact_email, description, owner_id } = req.body;
  const newHouse = {
    id: Date.now(),
    name,
    address: address || "Poblacion, Kabacan",
    lat: 7.1100 + (Math.random() - 0.5) * 0.008,
    lng: 124.8380 + (Math.random() - 0.5) * 0.008,
    description: description || "",
    contact_name: contact_name || "Owner",
    contact_phone: contact_phone || "",
    contact_email: contact_email || "",
    price: Number(price),
    total: Number(total),
    available: Number(available),
    type: type || "Shared room",
    amenities: Array.isArray(amenities) ? amenities : (amenities ? amenities.split(',').map(a => a.trim()) : []),
    house_rules: house_rules || "Standard rules",
    rating: 5.0,
    owner_id: Number(owner_id) || 2,
    is_active: true
  };
  houses.push(newHouse);
  addNotification("New Listing", `Listing created: ${newHouse.name}`);
  res.status(201).json({ message: "House created", house: newHouse });
});

app.put('/api/houses/:id', (req, res) => {
  const { id } = req.params;
  const index = houses.findIndex(h => h.id == id);
  if (index === -1) return res.status(404).json({ error: "Not found" });
  houses[index] = { ...houses[index], ...req.body, id: Number(id) };
  res.json({ message: "Updated", house: houses[index] });
});

app.patch('/api/houses/:id/rooms', (req, res) => {
  const house = houses.find(h => h.id == req.params.id);
  if (!house) return res.status(404).json({ error: "Not found" });
  const nextAvailable = house.available + req.body.delta;
  if (nextAvailable < 0 || nextAvailable > house.total) return res.status(400).json({ error: "Invalid count" });
  house.available = nextAvailable;
  res.json({ message: "Rooms updated", house });
});

app.delete('/api/houses/:id', (req, res) => {
  houses = houses.filter(h => h.id != req.params.id);
  res.json({ message: "Deleted" });
});

// ==========================================
// INQUIRIES & MESSAGES API
// ==========================================

app.post('/api/inquiries', (req, res) => {
  const { house_id, inquirer_name, inquirer_contact, subject, message } = req.body;
  const house = houses.find(h => h.id == house_id);
  if (!house) return res.status(404).json({ error: "House not found" });

  const newInquiry = { 
    id: ++seq.i, 
    house_id: house.id, 
    house_name: house.name, 
    inquirer_name, 
    inquirer_contact, 
    subject: subject || `Inquiry for ${house.name}`, 
    status: "new", 
    created_at: nowIso(), 
    updated_at: nowIso() 
  };
  inquiries.push(newInquiry);
  messages.push({ id: ++seq.m, inquiry_id: newInquiry.id, sender_role: "inquirer", sender_name: inquirer_name, body: message, created_at: nowIso() });

  // AUTOMATICALLY CREATE A PENDING RESERVATION FOR DASHBOARD STATS
  const newReservation = {
    id: reservations.length + 1,
    house_id: house.id,
    house_name: house.name,
    student_name: inquirer_name,
    status: "Pending",
    date: nowIso()
  };
  reservations.push(newReservation);

  addNotification("New Inquiry & Reservation", `${inquirer_name} placed a reservation inquiry for ${house.name}`);
  res.status(201).json({ message: "Inquiry and reservation created", inquiry: newInquiry, reservation: newReservation });
});

// ADD RESERVATIONS API ENDPOINT
app.get('/api/reservations', (req, res) => res.json(reservations));

// ==========================================
// FAVORITES & RESERVATIONS API
// ==========================================

app.get('/api/favorites', (req, res) => res.json(favorites));

app.post('/api/favorites/toggle', (req, res) => {
  const { houseId, name, location, price } = req.body;
  const index = favorites.findIndex(f => f.houseId === houseId);
  if (index !== -1) {
    favorites.splice(index, 1);
    res.json({ action: 'removed', favorites });
  } else {
    favorites.push({ houseId, name, location, price });
    res.json({ action: 'added', favorites });
  }
});

app.get('/api/reservations', (req, res) => res.json(reservations));

app.post('/api/reservations', (req, res) => {
  const newReservation = { id: Date.now(), ...req.body, status: "Pending" };
  reservations.push(newReservation);
  addNotification("Reservation Request", `${req.body.studentName} booked ${req.body.houseName}`);
  res.status(201).json({ message: "Reserved", reservation: newReservation });
});

app.delete('/api/reservations/:id', (req, res) => {
  reservations = reservations.filter(r => r.id != req.params.id);
  res.json({ message: "Cancelled" });
});
const payments = [];

app.post('/api/payments', (req, res) => {
  const { houseId, tenantName, amount, method, referenceNumber } = req.body;

  if (!houseId || !tenantName || !amount || Number(amount) <= 0) {
    return res.status(400).json({ error: 'Missing or invalid payment details' });
  }

  const house = houses.find(h => String(h.id) === String(houseId));
  if (!house) {
    return res.status(404).json({ error: 'Boarding house not found' });
  }

  const payment = {
    id: Date.now(),
    houseId: house.id,
    houseName: house.name,
    tenantName: String(tenantName).trim(),
    amount: Number(amount),
    method: method || 'GCash',
    referenceNumber: referenceNumber ? String(referenceNumber).trim() : `PAY-${Date.now()}`,
    status: 'Paid',
    createdAt: nowIso()
  };

  payments.push(payment);

  reservations.push({
    id: reservations.length + 1,
    house_id: house.id,
    house_name: house.name,
    student_name: payment.tenantName,
    status: 'Paid',
    date: nowIso()
  });

  if (typeof house.available === 'number' && house.available > 0) {
    house.available -= 1;
  }

  addNotification('Payment Received', `${payment.tenantName} paid ₱${payment.amount.toLocaleString()} for ${house.name} (${payment.method})`);
  res.status(201).json({ payment, house });
});

app.get('/api/payments', (req, res) => {
  res.json(payments);
});
// ==========================================
// USER DIRECTORY API
// ==========================================

app.get('/api/users', (req, res) => res.json(users));

app.post('/api/users/register', (req, res) => {
  const { name, email, password, role } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "Email and password are required" });
  }

  const existingUser = users.find(u => u.email.toLowerCase() === email.trim().toLowerCase());
  if (existingUser) {
    return res.status(400).json({ error: "User already exists with this email" });
  }

  const newUser = {
    id: users.length + 1,
    name: name || "New User",
    email: email.trim(),
    password: password.trim(),
    role: role || "Student",
    isActive: true
  };

  users.push(newUser);
  addNotification("User Registered", `${newUser.name} created an account as ${newUser.role}`);
  res.status(201).json({ message: "User registered successfully", user: newUser });
});

app.patch('/api/users/:id/deactivate', (req, res) => {
  const user = users.find(u => u.id == req.params.id);
  if (user) user.isActive = false;
  res.json({ message: "User deactivated", user });
});

app.patch('/api/users/:id/role', (req, res) => {
  const user = users.find(u => u.id == req.params.id);
  if (user) user.role = req.body.role;
  res.json({ message: "Role updated", user });
});

app.get('/api/dashboard', (req, res) => {
  res.json({
    systemInfo: {
      totalUsers: users.length,
      totalHouses: houses.length,
      availableRooms: houses.reduce((s, h) => s + h.available, 0),
      totalReservations: reservations.length,
      totalInquiries: inquiries.length,
      unreadNotifications: notifications.filter(n => !n.read).length
    }
  });
});

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));

app.listen(PORT, '0.0.0.0', () => {
  console.log(`KabacanStays Server running on port ${PORT}`);
});