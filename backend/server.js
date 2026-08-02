const express = require('express');
const cors = require('cors');
const path = require('path');
const mongoose = require('mongoose');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();
const DEFAULT_PORT = Number(process.env.PORT) || 5000;
const RAW_MONGODB_URI = process.env.MONGODB_URI ? process.env.MONGODB_URI.trim() : '';
const MONGODB_URI = RAW_MONGODB_URI && !RAW_MONGODB_URI.includes('<') ? RAW_MONGODB_URI : 'mongodb://127.0.0.1:27017/co-climate';
const frontendDir = path.join(__dirname, '..', 'frontend');

app.disable('x-powered-by');
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use((req, res, next) => {
  if (req.path === '/sw.js' || req.path === '/manifest.json') {
    res.set('Cache-Control', 'no-store, no-cache, must-revalidate');
  } else if (req.path.endsWith('.html') || req.path.endsWith('.js') || req.path.endsWith('.css') || req.path.endsWith('.json') || req.path.endsWith('.png') || req.path.endsWith('.svg')) {
    res.set('Cache-Control', 'public, max-age=3600');
  }
  next();
});
app.use(express.static(frontendDir, { index: false }));

const userSchema = new mongoose.Schema(
  {
    id: { type: String, unique: true, sparse: true },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['admin', 'manager', 'field_officer', 'user'], default: 'user' },
    department: { type: String, default: 'Operations' },
    avatar: { type: String, default: 'U' },
    phone: { type: String, default: '' },
    status: { type: String, enum: ['active', 'inactive'], default: 'active' },
    createdDate: { type: Date, default: Date.now }
  },
  { timestamps: true }
);

const User = mongoose.models.User || mongoose.model('User', userSchema);

const monitoringSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    date: { type: String, required: true },
    siteId: { type: String, default: '' },
    projectId: { type: String, default: '' },
    survival: { type: String, default: '' },
    trees: { type: String, default: '' },
    officer: { type: String, default: '' },
    remarks: { type: String, default: '' },
    photo: { type: String, default: '' }
  },
  { timestamps: true }
);

const projectSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, default: '' },
    desc: { type: String, default: '' },
    location: { type: String, default: '' },
    area: { type: String, default: '' },
    start: { type: String, default: '' },
    end: { type: String, default: '' },
    status: { type: String, default: 'active' },
    manager: { type: String, default: '' }
  },
  { timestamps: true }
);

const siteSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, default: '' },
    projectId: { type: String, default: '' },
    location: { type: String, default: '' },
    lat: { type: String, default: '' },
    long: { type: String, default: '' },
    area: { type: String, default: '' }
  },
  { timestamps: true }
);

const milestoneSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, default: '' },
    projectId: { type: String, default: '' },
    target: { type: String, default: '' },
    completion: { type: String, default: '' },
    status: { type: String, default: 'planned' },
    remarks: { type: String, default: '' }
  },
  { timestamps: true }
);

const documentSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    name: { type: String, default: '' },
    size: { type: String, default: '' },
    date: { type: String, default: '' },
    category: { type: String, default: '' },
    fileData: { type: String, default: '' }
  },
  { timestamps: true }
);

const alertSchema = new mongoose.Schema(
  {
    id: { type: String, required: true, unique: true },
    type: { type: String, default: '' },
    message: { type: String, default: '' },
    priority: { type: String, default: 'medium' },
    date: { type: String, default: '' },
    status: { type: String, default: 'unread' }
  },
  { timestamps: true }
);

const MonitoringRecord = mongoose.models.MonitoringRecord || mongoose.model('MonitoringRecord', monitoringSchema);
const ProjectRecord = mongoose.models.ProjectRecord || mongoose.model('ProjectRecord', projectSchema);
const SiteRecord = mongoose.models.SiteRecord || mongoose.model('SiteRecord', siteSchema);
const MilestoneRecord = mongoose.models.MilestoneRecord || mongoose.model('MilestoneRecord', milestoneSchema);
const DocumentRecord = mongoose.models.DocumentRecord || mongoose.model('DocumentRecord', documentSchema);
const AlertRecord = mongoose.models.AlertRecord || mongoose.model('AlertRecord', alertSchema);

const demoUsers = [
  {
    name: 'Admin User',
    email: 'admin@coclimate.org',
    password: 'admin123',
    role: 'admin',
    department: 'Environmental Operations',
    avatar: 'A',
    phone: '+91 98765 43210',
    status: 'active'
  },
  {
    name: 'Project Manager',
    email: 'manager@coclimate.org',
    password: 'manager123',
    role: 'manager',
    department: 'Forestry Restoration',
    avatar: 'M',
    phone: '+91 98765 43211',
    status: 'active'
  },
  {
    name: 'Field Officer',
    email: 'field@coclimate.org',
    password: 'field123',
    role: 'field_officer',
    department: 'Plantation Monitoring',
    avatar: 'S',
    phone: '+91 98765 43212',
    status: 'active'
  },
  {
    name: 'Standard User',
    email: 'user@coclimate.org',
    password: 'user123',
    role: 'user',
    department: 'External Audit & Reports',
    avatar: 'R',
    phone: '+91 98765 43213',
    status: 'active'
  }
];

let inMemoryUsers = demoUsers.map((user, index) => ({
  ...user,
  id: `usr-${String(index + 1).padStart(3, '0')}`,
  _id: `mock-uid-${index + 1}`,
  createdAt: new Date().toISOString()
}));
let inMemoryMonitoring = [];
let inMemoryProjects = [
  { id: 'project-1', name: 'Amazon Reforest', desc: 'Amazon rainforest restoration project', location: 'Brazil', area: '500', start: '2025-01-01', end: '2027-12-31', status: 'active', manager: 'Project Manager' },
  { id: 'project-2', name: 'Coastal Mangroves', desc: 'Coastal mangrove restoration', location: 'India', area: '300', start: '2025-02-15', end: '2026-12-31', status: 'active', manager: 'Project Manager' },
  { id: 'project-3', name: 'Highland Afforestation', desc: 'Highland afforestation initiative', location: 'Nepal', area: '450', start: '2025-03-01', end: '2028-06-30', status: 'pending', manager: 'Project Manager' }
];
let inMemorySites = [];
let inMemoryMilestones = [];
let inMemoryDocs = [];
let inMemoryAlerts = [];

const isDbConnected = () => mongoose.connection.readyState === 1;

async function seedDemoUsers() {
  try {
    const existingCount = await User.countDocuments();
    if (existingCount > 0) return;

    const seededUsers = demoUsers.map((user, index) => ({
      ...user,
      id: `usr-${String(index + 1).padStart(3, '0')}`
    }));

    await User.insertMany(seededUsers);
    console.log('Seeded demo users into MongoDB.');
  } catch (error) {
    console.warn('Could not seed demo users:', error.message);
  }
}

async function connectToMongoDB() {
  try {
    if (RAW_MONGODB_URI && RAW_MONGODB_URI.includes('<')) {
      console.warn('MongoDB Atlas URI is still a placeholder. Update backend/.env with your Atlas connection string to persist data.');
    }

    await mongoose.connect(MONGODB_URI, {
      serverSelectionTimeoutMS: 10000,
      socketTimeoutMS: 45000,
      autoIndex: true,
      maxPoolSize: 10
    });

    console.log(`MongoDB connected successfully using ${MONGODB_URI.includes('mongodb+srv://') ? 'Atlas' : 'local'} connection.`);
    await seedDemoUsers();
  } catch (error) {
    console.warn('MongoDB is not available, continuing in demo mode:', error.message);
  }
}

async function registerUser(req, res) {
  try {
    const { name, email, password, role, department, phone } = req.body || {};

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, message: 'Name, email, and password are required' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    if (!isDbConnected()) {
      const existingUser = inMemoryUsers.find(u => u.email === normalizedEmail);
      if (existingUser) {
        return res.status(409).json({ success: false, message: 'An account with this email already exists' });
      }

      const normalizedRole = String(role || 'user').toLowerCase();
      const allowedRoles = ['manager', 'field_officer', 'user'];
      const safeRole = allowedRoles.includes(normalizedRole) ? normalizedRole : 'user';

      const newUser = {
        id: `usr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        _id: `mock-uid-${Date.now()}`,
        name: String(name).trim(),
        email: normalizedEmail,
        password: String(password),
        role: safeRole,
        department: department ? String(department).trim() : 'Operations',
        avatar: safeRole === 'manager' ? 'M' : safeRole === 'field_officer' ? 'F' : 'U',
        phone: phone ? String(phone).trim() : '',
        status: 'active',
        createdAt: new Date().toISOString()
      };

      inMemoryUsers.push(newUser);
      return res.status(201).json({
        success: true,
        message: 'Account created successfully (Demo Mode)',
        user: {
          id: newUser.id,
          name: newUser.name,
          email: newUser.email,
          role: newUser.role,
          department: newUser.department,
          avatar: newUser.avatar
        }
      });
    }

    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists' });
    }

    const normalizedRole = String(role || 'user').toLowerCase();
    const allowedRoles = ['manager', 'field_officer', 'user'];
    const safeRole = allowedRoles.includes(normalizedRole) ? normalizedRole : 'user';

    console.log('Register request:', normalizedEmail, safeRole);

    const newUser = await User.create({
      id: `usr-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      name: String(name).trim(),
      email: normalizedEmail,
      password: String(password),
      role: safeRole,
      department: department ? String(department).trim() : 'Operations',
      avatar: safeRole === 'manager' ? 'M' : safeRole === 'field_officer' ? 'F' : 'U',
      phone: phone ? String(phone).trim() : '',
      status: 'active'
    });

    return res.status(201).json({
      success: true,
      message: 'Account created successfully',
      user: {
        id: newUser.id || newUser._id,
        name: newUser.name,
        email: newUser.email,
        role: newUser.role,
        department: newUser.department,
        avatar: newUser.avatar
      }
    });
  } catch (error) {
    console.error('Registration error:', error);
    const message = error.code === 11000 ? 'Email address is already registered' : 'Unable to create account';
    return res.status(error.code === 11000 ? 409 : 500).json({ success: false, message, error: error.message });
  }
}

async function authenticateUser(req, res) {
  try {
    const { email, password, role } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, message: 'Email and password are required' });
    }

    const normalizedEmail = String(email).trim().toLowerCase();

    if (!isDbConnected()) {
      const user = inMemoryUsers.find(u => u.email === normalizedEmail);

      if (!user || user.password !== String(password)) {
        return res.status(401).json({ success: false, message: 'Invalid credentials' });
      }

      if (user.status !== 'active') {
        return res.status(403).json({ success: false, message: 'Account is inactive' });
      }

      const requestedRole = String(role || '').toLowerCase();
      if (requestedRole === 'admin' && user.role !== 'admin') {
        return res.status(403).json({ success: false, message: 'Admin access is restricted to admin accounts' });
      }

      if (requestedRole === 'staff' && !['manager', 'field_officer', 'user'].includes(user.role)) {
        return res.status(403).json({ success: false, message: 'Staff access is restricted to staff accounts' });
      }

      if (requestedRole && requestedRole !== 'admin' && requestedRole !== 'staff' && user.role !== requestedRole) {
        return res.status(403).json({ success: false, message: 'Role mismatch' });
      }

      return res.json({
        success: true,
        user: {
          id: user.id || user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          department: user.department,
          avatar: user.avatar
        },
        token: `demo-token-${user.email}`
      });
    }

    const user = await User.findOne({ email: normalizedEmail });

    if (!user || user.password !== String(password)) {
      return res.status(401).json({ success: false, message: 'Invalid credentials' });
    }

    if (user.status !== 'active') {
      return res.status(403).json({ success: false, message: 'Account is inactive' });
    }

    const requestedRole = String(role || '').toLowerCase();
    if (requestedRole === 'admin' && user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Admin access is restricted to admin accounts' });
    }

    if (requestedRole === 'staff' && !['manager', 'field_officer', 'user'].includes(user.role)) {
      return res.status(403).json({ success: false, message: 'Staff access is restricted to staff accounts' });
    }

    if (requestedRole && requestedRole !== 'admin' && requestedRole !== 'staff' && user.role !== requestedRole) {
      return res.status(403).json({ success: false, message: 'Role mismatch' });
    }

    return res.json({
      success: true,
      user: {
        id: user.id || user._id,
        name: user.name,
        email: user.email,
        role: user.role,
        department: user.department,
        avatar: user.avatar
      },
      token: `demo-token-${user.email}`
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({ success: false, message: 'Internal server error' });
  }
}

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'frontend', 'login.html'));
});

app.get('/login.html', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'frontend', 'login.html'));
});

app.get('/index.html', (req, res) => {
  res.sendFile(path.join(frontendDir, 'index.html'));
});

app.get('/sw.js', (req, res) => {
  res.set('Service-Worker-Allowed', '/');
  res.sendFile(path.join(frontendDir, 'sw.js'));
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'co-climate-backend',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'demo-mode',
    mongodbUri: MONGODB_URI
  });
});
app.post('/api/login', async (req, res) => {
  return authenticateUser(req, res);
});
app.post('/api/auth/login', async (req, res) => {
  return authenticateUser(req, res);
});
app.post(['/api/register', '/api/auth/register'], async (req, res) => {
  return registerUser(req, res);
});
app.get('/api/dashboard', (req, res) => {
  res.json({
    totalArea: '1250 ha',
    plantedTrees: '480,000',
    survivalRate: '91%',
    nextMonitoring: '2026-07-20',
    alertCount: 3,
    projects: [
      { name: 'Amazon Reforest', status: 'Active' },
      { name: 'Coastal Mangroves', status: 'Monitoring' },
      { name: 'Highland Afforestation', status: 'Planned' }
    ]
  });
});
app.get('/api/users', async (req, res) => {
  try {
    if (!isDbConnected()) {
      return res.json(inMemoryUsers.map(({ password, ...u }) => u));
    }
    const users = await User.find({}, '-password').lean();
    res.json(users);
  } catch (error) {
    console.error('User fetch error:', error);
    res.status(500).json({ success: false, message: 'Unable to fetch users' });
  }
});
app.get('/api/users/:id', async (req, res) => {
    try {
        const queryId = req.params.id;
        if (!isDbConnected()) {
          const user = inMemoryUsers.find(u => u.id === queryId || u._id === queryId);
          if (!user) {
            return res.status(404).json({ success: false, message: 'User not found' });
          }
          const { password, ...safeUser } = user;
          return res.json(safeUser);
        }

        const query = mongoose.Types.ObjectId.isValid(queryId) ? { _id: queryId } : { id: queryId };
        const user = await User.findOne(query, '-password');

        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        res.json(user);

    } catch (err) {
        console.log(err);
        res.status(500).json({
            success: false,
            message: 'Server Error'
        });
    }
});
app.put('/api/users/:id', async (req, res) => {
    try {

        console.log("User ID:", req.params.id);
        console.log("Body:", req.body);
        const queryId = req.params.id;

        if (!isDbConnected()) {
          const idx = inMemoryUsers.findIndex(u => u.id === queryId || u._id === queryId);
          if (idx === -1) {
            return res.status(404).json({ success: false, message: "User not found" });
          }
          inMemoryUsers[idx] = { ...inMemoryUsers[idx], ...req.body };
          return res.json({ success: true, user: inMemoryUsers[idx] });
        }

        const query = mongoose.Types.ObjectId.isValid(queryId) ? { _id: queryId } : { id: queryId };
        const updatedUser = await User.findOneAndUpdate(
            query,
            req.body,
            { new: true }
        );

        console.log("Updated User:", updatedUser);

        if (!updatedUser) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        res.json({
            success: true,
            user: updatedUser
        });

    } catch (error) {

        console.error("UPDATE ERROR:", error);

        res.status(500).json({
            success: false,
            message: "Unable to update user"
        });
    }
});
app.delete('/api/users/:id', async (req, res) => {
    try {
        const queryId = req.params.id;

        if (!isDbConnected()) {
          inMemoryUsers = inMemoryUsers.filter(u => u.id !== queryId && u._id !== queryId);
          return res.json({ success: true, message: "User deleted successfully" });
        }

        const query = mongoose.Types.ObjectId.isValid(queryId) ? { _id: queryId } : { id: queryId };
        const deletedUser = await User.findOneAndDelete(query);

        if (!deletedUser) {
            return res.status(404).json({
                success: false,
                message: "User not found"
            });
        }

        res.json({
            success: true,
            message: "User deleted successfully"
        });

    } catch (error) {

        console.error(error);

        res.status(500).json({
            success: false,
            message: "Unable to delete user"
        });

    }
});
app.post('/api/users', async (req, res) => {

    try {

        const {
            name,
            email,
            password,
            phone,
            role,
            department,
            status
        } = req.body || {};

        if (!name || !email) {
            return res.status(400).json({
                success: false,
                message: "Name and email are required"
            });
        }

        const normalizedEmail = email.toLowerCase();

        if (!isDbConnected()) {
          const existingUser = inMemoryUsers.find(u => u.email === normalizedEmail);
          if (existingUser) {
            return res.status(409).json({ success: false, message: "Email already exists" });
          }
          const newUser = {
            id: `usr-${Date.now()}`,
            _id: `mock-uid-${Date.now()}`,
            name,
            email: normalizedEmail,
            password,
            phone,
            role,
            department,
            status,
            avatar: name.charAt(0).toUpperCase(),
            createdAt: new Date().toISOString()
          };
          inMemoryUsers.push(newUser);
          return res.status(201).json({
            success: true,
            message: "User created successfully",
            user: newUser
          });
        }

        // Check if email already exists
        const existingUser = await User.findOne({
            email: normalizedEmail
        });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "Email already exists"
            });
        }

        // Create new user
        const newUser = await User.create({

            id: `usr-${Date.now()}`,

            name,

            email: normalizedEmail,

            password,

            phone,

            role,

            department,

            status,

            avatar: name.charAt(0).toUpperCase()

        });

        res.status(201).json({

            success: true,

            message: "User created successfully",

            user: newUser

        });

    }

    catch (error) {

        console.error(error);

        res.status(500).json({

            success: false,

            message: "Unable to create user"

        });

    }

});
app.get('/api/monitoring', async (req, res) => {
  try {
    if (!isDbConnected()) {
      return res.json(inMemoryMonitoring);
    }

    const records = await MonitoringRecord.find({}).sort({ date: -1, createdAt: -1 }).lean();
    res.json(records.map(record => ({
      ...record,
      id: record.id || record._id.toString()
    })));
  } catch (error) {
    console.error('Monitoring fetch error:', error);
    res.status(500).json({ success: false, message: 'Unable to fetch monitoring records' });
  }
});
app.post('/api/monitoring', async (req, res) => {
  try {
    const payload = req.body || {};
    const recordId = payload.id || `mon-${Date.now()}`;

    if (!isDbConnected()) {
      const index = inMemoryMonitoring.findIndex(item => item.id === recordId);
      const savedRecord = { ...payload, id: recordId };
      if (index >= 0) {
        inMemoryMonitoring[index] = savedRecord;
      } else {
        inMemoryMonitoring.unshift(savedRecord);
      }
      return res.json(savedRecord);
    }

    const savedRecord = await MonitoringRecord.findOneAndUpdate(
      { id: recordId },
      { $set: { ...payload, id: recordId } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean();
    res.json({
      ...savedRecord,
      id: savedRecord.id || savedRecord._id.toString()
    });
  } catch (error) {
    console.error('Monitoring save error:', error);
    res.status(500).json({ success: false, message: 'Unable to save monitoring record' });
  }
});
app.delete('/api/monitoring/:id', async (req, res) => {
  try {
    if (!isDbConnected()) {
      inMemoryMonitoring = inMemoryMonitoring.filter(item => item.id !== req.params.id);
      return res.json({ success: true, id: req.params.id });
    }

    await MonitoringRecord.deleteOne({ id: req.params.id });
    res.json({ success: true, id: req.params.id });
  } catch (error) {
    console.error('Monitoring delete error:', error);
    res.status(500).json({ success: false, message: 'Unable to delete monitoring record' });
  }
});
app.get('/api/projects', async (req, res) => {
  try {
    if (!isDbConnected()) {
      return res.json(inMemoryProjects);
    }

    const records = await ProjectRecord.find({}).sort({ createdAt: -1 }).lean();
    res.json(records);
  } catch (error) {
    console.error('Project fetch error:', error);
    res.status(500).json({ success: false, message: 'Unable to fetch projects' });
  }
});
app.post('/api/projects', async (req, res) => {
  try {
    const payload = req.body || {};
    const recordId = payload.id || `proj-${Date.now()}`;

    if (!isDbConnected()) {
      const index = inMemoryProjects.findIndex(item => item.id === recordId);
      const savedRecord = { ...payload, id: recordId };
      if (index >= 0) {
        inMemoryProjects[index] = savedRecord;
      } else {
        inMemoryProjects.unshift(savedRecord);
      }
      return res.json(savedRecord);
    }

    const savedRecord = await ProjectRecord.findOneAndUpdate(
      { id: recordId },
      { $set: { ...payload, id: recordId } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean();
    res.json(savedRecord);
  } catch (error) {
    console.error('Project save error:', error);
    res.status(500).json({ success: false, message: 'Unable to save project' });
  }
});
app.delete('/api/projects/:id', async (req, res) => {
  try {
    if (!isDbConnected()) {
      inMemoryProjects = inMemoryProjects.filter(item => item.id !== req.params.id);
      return res.json({ success: true, id: req.params.id });
    }

    await ProjectRecord.deleteOne({ id: req.params.id });
    res.json({ success: true, id: req.params.id });
  } catch (error) {
    console.error('Project delete error:', error);
    res.status(500).json({ success: false, message: 'Unable to delete project' });
  }
});
app.get('/api/sites', async (req, res) => {
  try {
    if (!isDbConnected()) {
      return res.json(inMemorySites);
    }

    const records = await SiteRecord.find({}).sort({ createdAt: -1 }).lean();
    res.json(records);
  } catch (error) {
    console.error('Site fetch error:', error);
    res.status(500).json({ success: false, message: 'Unable to fetch sites' });
  }
});
app.post('/api/sites', async (req, res) => {
  try {
    const payload = req.body || {};
    const recordId = payload.id || `site-${Date.now()}`;

    if (!isDbConnected()) {
      const index = inMemorySites.findIndex(item => item.id === recordId);
      const savedRecord = { ...payload, id: recordId };
      if (index >= 0) {
        inMemorySites[index] = savedRecord;
      } else {
        inMemorySites.unshift(savedRecord);
      }
      return res.json(savedRecord);
    }

    const savedRecord = await SiteRecord.findOneAndUpdate(
      { id: recordId },
      { $set: { ...payload, id: recordId } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean();
    res.json(savedRecord);
  } catch (error) {
    console.error('Site save error:', error);
    res.status(500).json({ success: false, message: 'Unable to save site' });
  }
});
app.delete('/api/sites/:id', async (req, res) => {
  try {
    if (!isDbConnected()) {
      inMemorySites = inMemorySites.filter(item => item.id !== req.params.id);
      return res.json({ success: true, id: req.params.id });
    }

    await SiteRecord.deleteOne({ id: req.params.id });
    res.json({ success: true, id: req.params.id });
  } catch (error) {
    console.error('Site delete error:', error);
    res.status(500).json({ success: false, message: 'Unable to delete site' });
  }
});
app.get('/api/milestones', async (req, res) => {
  try {
    if (!isDbConnected()) {
      return res.json(inMemoryMilestones);
    }

    const records = await MilestoneRecord.find({}).sort({ createdAt: -1 }).lean();
    res.json(records);
  } catch (error) {
    console.error('Milestone fetch error:', error);
    res.status(500).json({ success: false, message: 'Unable to fetch milestones' });
  }
});
app.post('/api/milestones', async (req, res) => {
  try {
    const payload = req.body || {};
    const recordId = payload.id || `ms-${Date.now()}`;

    if (!isDbConnected()) {
      const index = inMemoryMilestones.findIndex(item => item.id === recordId);
      const savedRecord = { ...payload, id: recordId };
      if (index >= 0) {
        inMemoryMilestones[index] = savedRecord;
      } else {
        inMemoryMilestones.unshift(savedRecord);
      }
      return res.json(savedRecord);
    }

    const savedRecord = await MilestoneRecord.findOneAndUpdate(
      { id: recordId },
      { $set: { ...payload, id: recordId } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean();
    res.json(savedRecord);
  } catch (error) {
    console.error('Milestone save error:', error);
    res.status(500).json({ success: false, message: 'Unable to save milestone' });
  }
});
app.delete('/api/milestones/:id', async (req, res) => {
  try {
    if (!isDbConnected()) {
      inMemoryMilestones = inMemoryMilestones.filter(item => item.id !== req.params.id);
      return res.json({ success: true, id: req.params.id });
    }

    await MilestoneRecord.deleteOne({ id: req.params.id });
    res.json({ success: true, id: req.params.id });
  } catch (error) {
    console.error('Milestone delete error:', error);
    res.status(500).json({ success: false, message: 'Unable to delete milestone' });
  }
});
app.get('/api/docs', async (req, res) => {
  try {
    if (!isDbConnected()) {
      return res.json(inMemoryDocs);
    }

    const records = await DocumentRecord.find({}).sort({ createdAt: -1 }).lean();
    res.json(records);
  } catch (error) {
    console.error('Document fetch error:', error);
    res.status(500).json({ success: false, message: 'Unable to fetch documents' });
  }
});
app.post('/api/docs', async (req, res) => {
  try {
    const payload = req.body || {};
    const recordId = payload.id || `doc-${Date.now()}`;

    if (!isDbConnected()) {
      const index = inMemoryDocs.findIndex(item => item.id === recordId);
      const savedRecord = { ...payload, id: recordId };
      if (index >= 0) {
        inMemoryDocs[index] = savedRecord;
      } else {
        inMemoryDocs.unshift(savedRecord);
      }
      return res.json(savedRecord);
    }

    const savedRecord = await DocumentRecord.findOneAndUpdate(
      { id: recordId },
      { $set: { ...payload, id: recordId } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean();
    res.json(savedRecord);
  } catch (error) {
    console.error('Document save error:', error);
    res.status(500).json({ success: false, message: 'Unable to save document' });
  }
});
app.delete('/api/docs/:id', async (req, res) => {
  try {
    if (!isDbConnected()) {
      inMemoryDocs = inMemoryDocs.filter(item => item.id !== req.params.id);
      return res.json({ success: true, id: req.params.id });
    }

    await DocumentRecord.deleteOne({ id: req.params.id });
    res.json({ success: true, id: req.params.id });
  } catch (error) {
    console.error('Document delete error:', error);
    res.status(500).json({ success: false, message: 'Unable to delete document' });
  }
});
app.get('/api/alerts', async (req, res) => {
  try {
    if (!isDbConnected()) {
      return res.json(inMemoryAlerts);
    }

    const records = await AlertRecord.find({}).sort({ createdAt: -1 }).lean();
    res.json(records);
  } catch (error) {
    console.error('Alert fetch error:', error);
    res.status(500).json({ success: false, message: 'Unable to fetch alerts' });
  }
});
app.post('/api/alerts', async (req, res) => {
  try {
    const payload = req.body || {};
    const recordId = payload.id || `al-${Date.now()}`;

    if (!isDbConnected()) {
      const index = inMemoryAlerts.findIndex(item => item.id === recordId);
      const savedRecord = { ...payload, id: recordId };
      if (index >= 0) {
        inMemoryAlerts[index] = savedRecord;
      } else {
        inMemoryAlerts.unshift(savedRecord);
      }
      return res.json(savedRecord);
    }

    const savedRecord = await AlertRecord.findOneAndUpdate(
      { id: recordId },
      { $set: { ...payload, id: recordId } },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean();
    res.json(savedRecord);
  } catch (error) {
    console.error('Alert save error:', error);
    res.status(500).json({ success: false, message: 'Unable to save alert' });
  }
});
app.delete('/api/alerts/:id', async (req, res) => {
  try {
    if (!isDbConnected()) {
      inMemoryAlerts = inMemoryAlerts.filter(item => item.id !== req.params.id);
      return res.json({ success: true, id: req.params.id });
    }

    await AlertRecord.deleteOne({ id: req.params.id });
    res.status(500).json({ success: false, message: 'Unable to delete alert' });
  } catch (error) {
    console.error('Alert delete error:', error);
    res.status(500).json({ success: false, message: 'Unable to delete alert' });
  }
});
function startServer(port) {
  const server = app.listen(port, () => {
    console.log(`Co-Climate backend running on http://localhost:${port}`);
    connectToMongoDB();
  });
  server.on('error', (error) => {
    if (error.code === 'EADDRINUSE') {
      console.warn(`Port ${port} is busy. Trying ${port + 1}...`);
      startServer(port + 1);
    } else {
      console.error(error);
      process.exit(1);
    }
  });
}
startServer(DEFAULT_PORT);
