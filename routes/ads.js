const express = require('express');
const router = express.Router();
const { isAuthenticated } = require('../middleware/auth');
const Ad = require('../models/Ad');
const AdPlacement = require('../models/AdPlacement');

// Ads Management Page
router.get('/ads-management', isAuthenticated, async (req, res) => {
    try {
        // Get query parameters
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || process.env.PAGINATION_LIMIT;
        const search = req.query.search || '';
        const searchQuery = req.query.search != undefined ? req.query.search.trim() : '';
        const statusFilter = req.query.status || '';
        const adTypeFilter = req.query.adType || '';

        // Build query object
        let query = {};
        
        // Add search filter
        if (searchQuery) {
            query.$or = [
                { title: { $regex: searchQuery, $options: 'i' } },
                { description: { $regex: searchQuery, $options: 'i' } }
            ];
        }

        // Add status filter
        /* if (statusFilter) {
            query.status = statusFilter;
        }
 */
        // Add ad type filter
        if (adTypeFilter) {
            query.ad_type = adTypeFilter;
        }

        // Calculate skip value
        const skip = (page - 1) * limit;

        // Get total count for pagination
        const totalItems = await Ad.countDocuments(query);
        const totalPages = Math.ceil(totalItems / limit);

        // Fetch ads with pagination
        const ads = await Ad.find(query)
            .populate('placement_id', 'placementId name pageLocation')
            .populate('created_by', 'fullName email')
            .populate('selected_pages', '_id name slug path')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .lean();

        const placements = await AdPlacement.find({ isActive: true })
            .select('placementId name')
            .lean();

        // Pagination object
        const pagination = {
            currentPage: page,
            totalPages: totalPages,
            totalItems: totalItems,
            limit: limit,
            hasPrev: page > 1,
            hasNext: page < totalPages,
            prevPage: page - 1,
            nextPage: page + 1
        };

        console.log("ads", ads);
        console.log("ads count", ads.length);
        console.log("pagination", pagination);

        res.render('ads/adsManagement', {
            title: "Ads Management",
            subTitle: "Manage Advertisements",
            ads: ads,
            placements: placements,
            pagination: pagination,
            search: searchQuery,
            statusFilter: statusFilter,
            adTypeFilter: adTypeFilter
        });
    } catch (error) {
        console.error('Error loading ads:', error);
        res.render('ads/adsManagement', {
            title: "Ads Management",
            subTitle: "Manage Advertisements",
            ads: [],
            placements: [],
            pagination: null,
            search: '',
            statusFilter: '',
            adTypeFilter: ''
        });
    }
});

// Add Ad Page
router.get('/add-ad', isAuthenticated, async (req, res) => {
    try {
        const placements = await AdPlacement.find({ isActive: true })
            .select('_id placementId name pageLocation dimensions')
            .lean();

        // Fetch pages from Page Master
        const Page = require('../models/Page');
        const pages = await Page.find({ status: 'active' })
            .select('_id name slug')
            .sort({ name: 1 })
            .lean();

        // console.log('Fetched pages for ads:', pages); // Debug log

        res.render('ads/addAd', {
            title: "Add Advertisement",
            subTitle: "Create New Ad",
            placements: placements,
            pages: pages
        });
    } catch (error) {
        console.error('Error loading add ad page:', error);
        res.render('ads/addAd', {
            title: "Add Advertisement",
            subTitle: "Create New Ad",
            placements: [],
            pages: []
        });
    }
});

// Edit Ad Page
router.get('/edit-ad/:id', isAuthenticated, async (req, res) => {
    try {
        const ad = await Ad.findById(req.params.id)
            .populate('placement_id')
            .populate('created_by', 'fullName email');

        if (!ad) {
            return res.redirect('/ads/ads-management');
        }

        const placements = await AdPlacement.find({ isActive: true })
            .select('_id placementId name pageLocation dimensions')
            .lean();

        // Fetch pages from Page Master
        const Page = require('../models/Page');
        const pages = await Page.find({ status: 'active' })
            .select('_id name slug')
            .sort({ name: 1 })
            .lean();

        res.render('ads/editAd', {
            title: "Edit Advertisement",
            subTitle: "Update Ad Details",
            ad: ad,
            placements: placements,
            pages: pages
        });
    } catch (error) {
        console.error('Error loading edit ad page:', error);
        res.redirect('/ads/ads-management');
    }
});

// Ad Placements Management Page
router.get('/placements', isAuthenticated, async (req, res) => {
    try {
        const placements = await AdPlacement.find()
            .populate('createdBy', 'fullName email')
            .sort({ createdAt: -1 })
            .lean();

        res.render('ads/adPlacements', {
            title: "Ad Placements",
            subTitle: "Manage Ad Placements",
            placements: placements
        });
    } catch (error) {
        console.error('Error loading placements:', error);
        res.render('ads/adPlacements', {
            title: "Ad Placements",
            subTitle: "Manage Ad Placements",
            placements: []
        });
    }
});

module.exports = router;
