const express = require('express');
const { body, validationResult } = require('express-validator');
const Book = require('../models/Book');
const { auth, adminAuth } = require('../middleware/auth');

const router = express.Router();

// Get all books
router.get('/', async (req, res) => {
    try {
        const books = await Book.find().sort({ createdAt: -1 });
        res.json(books);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// Get available books
router.get('/available', async (req, res) => {
    try {
        const books = await Book.find({ availableCopies: { $gt: 0 } }).sort({ createdAt: -1 });
        res.json(books);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// Get book by ID
router.get('/:id', async (req, res) => {
    try {
        const book = await Book.findById(req.params.id);
        if (!book) {
            return res.status(404).json({ message: 'Book not found' });
        }
        res.json(book);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// Create book (Admin only)
router.post('/', adminAuth, [
    body('title').notEmpty().withMessage('Title is required'),
    body('author').notEmpty().withMessage('Author is required'),
    body('isbn').notEmpty().withMessage('ISBN is required'),
    body('category').notEmpty().withMessage('Category is required'),
    body('totalCopies').isInt({ min: 1 }).withMessage('Total copies must be at least 1'),
    body('publishYear').isInt().withMessage('Publish year must be a number')
], async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { title, author, isbn, category, description, totalCopies, publishYear } = req.body;

        let book = await Book.findOne({ isbn });
        if (book) {
            return res.status(400).json({ message: 'Book with this ISBN already exists' });
        }

        book = new Book({
            title,
            author,
            isbn,
            category,
            description,
            totalCopies,
            availableCopies: totalCopies,
            publishYear
        });

        await book.save();
        res.status(201).json(book);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// Update book (Admin only)
router.put('/:id', adminAuth, async (req, res) => {
    try {
        const book = await Book.findById(req.params.id);
        if (!book) {
            return res.status(404).json({ message: 'Book not found' });
        }

        const updates = req.body;
        Object.keys(updates).forEach(key => {
            book[key] = updates[key];
        });

        await book.save();
        res.json(book);
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

// Delete book (Admin only)
router.delete('/:id', adminAuth, async (req, res) => {
    try {
        const book = await Book.findById(req.params.id);
        if (!book) {
            return res.status(404).json({ message: 'Book not found' });
        }

        await Book.findByIdAndDelete(req.params.id);
        res.json({ message: 'Book deleted successfully' });
    } catch (error) {
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
