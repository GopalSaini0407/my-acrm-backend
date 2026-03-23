const express = require("express");
const path = require("path");
const session = require('express-session');
const MongoStore = require('connect-mongo');
const expressLayouts = require('express-ejs-layouts');
const connectDB = require('./config/database');
require('dotenv').config();
const app = express();

// Connect to MongoDB
connectDB();

// Body parser middleware with increased limits for file uploads
const requestSizeLimit = process.env.REQUEST_SIZE_LIMIT || '50mb';
app.use(express.json({ limit: requestSizeLimit }));
app.use(express.urlencoded({ extended: true, limit: requestSizeLimit }));

// Trust proxy for Railway deployment
app.set('trust proxy', 1);

// Session configuration
app.use(session({
    secret: process.env.SESSION_SECRET || 'your-secret-key-change-in-production',
    resave: false,
    saveUninitialized: false,
    store: MongoStore.create({
        mongoUrl: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/acrm',
        touchAfter: 24 * 3600 // lazy session update
    }),
    cookie: {
        maxAge: 1000 * 60 * 60 * 24 * 7, // 7 days
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax'
    }
}));

// Static files
app.use(express.static('public'));
app.use('/css', express.static(__dirname + 'public/css'));
app.use('/fonts', express.static(__dirname + 'public/fonts'));
app.use('/images', express.static(__dirname + 'public/images'));
app.use('/js', express.static(__dirname + 'public/js'));
app.use('/webfonts', express.static(__dirname + 'public/webfonts'));
app.use('/uploads', express.static(__dirname + '/public/uploads'));

// EJS layouts
app.use(expressLayouts);
app.set('layout', './layout/layout');

// Load menus middleware (make menus available in all views)
const { loadMenus } = require('./middleware/menuMiddleware');
app.use(loadMenus);

// Load site settings middleware (make settings available in all views)
const { loadSiteSettings } = require('./middleware/siteSettingsMiddleware');
app.use(loadSiteSettings);

// Set up views directory and view engine
app.set("views", path.join(__dirname, "views"));
app.set("view engine", "ejs");

// Health check endpoint
app.get('/health', (req, res) => {
    const mongoose = require('mongoose');
    const dbStatus = mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
    res.json({
        status: 'ok',
        database: dbStatus,
        timestamp: new Date().toISOString()
    });
});

// API Routes
const authApi = require('./routes/api/authApi');
const userApi = require('./routes/api/userApi');
const roleApi = require('./routes/api/roleApi');
const permissionApi = require('./routes/api/permissionApi');
const pageApi = require('./routes/api/pageApi');
const contentApi = require('./routes/api/contentApi');
const seoApi = require('./routes/api/seoApi');
const uploadApi = require('./routes/api/uploadApi');
const adsApi = require('./routes/api/adsApi');
const mediaApi = require('./routes/api/mediaApi');
const menuApi = require('./routes/api/menuApi');
const urlRedirectApi = require('./routes/api/urlRedirectApi');
const leadsApi = require('./routes/api/leadsApi');
const sectionTypeApi = require('./routes/api/sectionTypeApi');

// Import Page Router & Define All Routes (MUST be before API routes to avoid conflicts)
const pageRouter = require('./routes/routes');

// Register API routes FIRST (before page router to prevent conflicts with dynamic routes)
app.use('/api/auth', authApi);
app.use('/api/users', userApi);
app.use('/api/roles', roleApi);
app.use('/api/permissions', permissionApi);
app.use('/api/pages', pageApi);
app.use('/api/content', contentApi);
app.use('/api', seoApi);
app.use('/api', uploadApi);
app.use('/api', adsApi);
app.use('/api/media', mediaApi);
app.use('/api/menus', menuApi);
app.use('/api/url-redirects', urlRedirectApi);
app.use('/api/leads', leadsApi);
app.use('/api/section-types', sectionTypeApi);

// Register page router AFTER API routes
pageRouter(app); // Pass the app object to the pageRouter function

// URL Redirect Middleware (after routes are registered, before 404)
const handleUrlRedirect = require('./middleware/urlRedirect');
app.use(handleUrlRedirect);

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(err.status || 500).json({
        success: false,
        message: err.message || 'Internal server error',
        error: process.env.NODE_ENV === 'development' ? err : {}
    });
});

// Start the server
const PORT = process.env.PORT || 8080;
app.listen(PORT, () => {
    console.log(`\nServer running on port ${PORT}`);
    console.log(`Local: http://localhost:${PORT}`);
    console.log(`Environment: ${process.env.NODE_ENV || 'development'}\n`);
});