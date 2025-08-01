const express = require('express');
const BorrowRequest = require('../models/BorrowRequest');
const Book = require('../models/Book');
const { auth, adminAuth } = require('../middleware/auth');

const router = express.Router();

// Create borrow request
router.post('/', auth, async (req, res) => {
    try {
        const { bookId } = req.body;

        const book = await Book.findById(bookId);
        if (!book) {
            return res.status(404).json({ message: 'Book not found' });
        }

        if (book.availableCopies <= 0) {
            return res.status(400).json({ message: 'Book not available' });
        }

        // Check if user already has pending/approved/borrowed request for this book
        const existingRequest = await BorrowRequest.findOne({
            user: req.user._id,
            book: bookId,
            status: { $in: ['pending', 'approved', 'borrowed'] }
        });

        if (existingRequest) {
            return res.status(400).json({ message: 'You already have a request for this book' });
        }

        const borrowRequest = new BorrowRequest({
            user: req.user._id,
            book: bookId
        });

        await borrowRequest.save();
        await borrowRequest.populate(['user', 'book']);

        res.status(201).json(borrowRequest);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// Get user's borrow history
router.get('/my-requests', auth, async (req, res) => {
    try {
        const requests = await BorrowRequest.find({ user: req.user._id })
            .populate('book')
            .sort({ createdAt: -1 });
        res.json(requests);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// Get all borrow requests (Admin only)
router.get('/all', adminAuth, async (req, res) => {
    try {
        const requests = await BorrowRequest.find()
            .populate(['user', 'book', 'approvedBy'])
            .sort({ createdAt: -1 });
        res.json(requests);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// Approve borrow request (Admin only)
router.put('/:id/approve', adminAuth, async (req, res) => {
    try {
        const request = await BorrowRequest.findById(req.params.id);
        if (!request) {
            return res.status(404).json({ message: 'Request not found' });
        }

        if (request.status !== 'pending') {
            return res.status(400).json({ message: 'Request is not pending' });
        }

        const book = await Book.findById(request.book);
        if (book.availableCopies <= 0) {
            return res.status(400).json({ message: 'Book not available' });
        }

        request.status = 'approved';
        request.approvedDate = new Date();
        request.approvedBy = req.user._id;

        book.availableCopies -= 1;

        await Promise.all([request.save(), book.save()]);
        await request.populate(['user', 'book', 'approvedBy']);

        res.json(request);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// Mark as borrowed (Admin only)
router.put('/:id/borrow', adminAuth, async (req, res) => {
    try {
        const request = await BorrowRequest.findById(req.params.id);
        if (!request) {
            return res.status(404).json({ message: 'Request not found' });
        }

        if (request.status !== 'approved') {
            return res.status(400).json({ message: 'Request is not approved' });
        }

        request.status = 'borrowed';
        request.borrowedDate = new Date();
        request.dueDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000); // 14 days from now

        await request.save();
        await request.populate(['user', 'book', 'approvedBy']);

        res.json(request);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// Mark as returned (Admin only)
router.put('/:id/return', adminAuth, async (req, res) => {
    try {
        const request = await BorrowRequest.findById(req.params.id);
        if (!request) {
            return res.status(404).json({ message: 'Request not found' });
        }

        if (request.status !== 'borrowed') {
            return res.status(400).json({ message: 'Book is not borrowed' });
        }

        const book = await Book.findById(request.book);

        request.status = 'returned';
        request.returnedDate = new Date();
        request.calculateFine();

        book.availableCopies += 1;

        await Promise.all([request.save(), book.save()]);
        await request.populate(['user', 'book', 'approvedBy']);

        res.json(request);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
