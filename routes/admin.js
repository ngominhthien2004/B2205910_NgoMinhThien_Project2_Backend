const express = require('express');
const router = express.Router();
const Book = require('../models/Book');
const User = require('../models/User');
const Borrowing = require('../models/Borrowing');
const auth = require('../middleware/auth');

// Middleware to check admin role
const adminAuth = (req, res, next) => {
  if (req.user.role !== 'admin') {
    return res.status(403).json({ message: 'Access denied. Admin role required.' });
  }
  next();
};

// Get all books
router.get('/books', auth, adminAuth, async (req, res) => {
  try {
    const books = await Book.find().sort({ createdAt: -1 });
    res.json(books);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create new book
router.post('/books', auth, adminAuth, async (req, res) => {
  try {
    const book = new Book({
      ...req.body,
      availableCopies: req.body.totalCopies
    });
    await book.save();
    res.status(201).json(book);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Update book
router.put('/books/:id', auth, adminAuth, async (req, res) => {
  try {
    const book = await Book.findById(req.params.id);
    if (!book) {
      return res.status(404).json({ message: 'Book not found' });
    }

    // Calculate available copies if total copies changed
    if (req.body.totalCopies && req.body.totalCopies !== book.totalCopies) {
      const difference = req.body.totalCopies - book.totalCopies;
      book.availableCopies = Math.max(0, book.availableCopies + difference);
    }

    Object.assign(book, req.body);
    await book.save();
    res.json(book);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Delete book
router.delete('/books/:id', auth, adminAuth, async (req, res) => {
  try {
    const book = await Book.findById(req.params.id);
    if (!book) {
      return res.status(404).json({ message: 'Book not found' });
    }

    // Check if book has active borrowings
    const activeBorrowings = await Borrowing.find({
      book: req.params.id,
      status: { $in: ['pending', 'approved', 'borrowed'] }
    });

    if (activeBorrowings.length > 0) {
      return res.status(400).json({ 
        message: 'Cannot delete book with active borrowings' 
      });
    }

    await Book.findByIdAndDelete(req.params.id);
    res.json({ message: 'Book deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get dashboard statistics
router.get('/dashboard', auth, adminAuth, async (req, res) => {
  try {
    const totalBooks = await Book.countDocuments();
    const totalUsers = await User.countDocuments({ role: 'user' });
    const pendingRequests = await Borrowing.countDocuments({ status: 'pending' });
    const borrowedBooks = await Borrowing.countDocuments({ status: 'borrowed' });
    const overdueBooks = await Borrowing.countDocuments({ status: 'overdue' });

    res.json({
      totalBooks,
      totalUsers,
      pendingRequests,
      borrowedBooks,
      overdueBooks
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
