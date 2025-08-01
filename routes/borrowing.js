const express = require('express');
const router = express.Router();
const Borrowing = require('../models/Borrowing');
const Book = require('../models/Book');
const auth = require('../middleware/auth');

// Get all borrow requests (admin only)
router.get('/', auth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const requests = await Borrowing.find()
      .populate('user', 'name email')
      .populate('book', 'title author')
      .sort({ requestDate: -1 });

    // Calculate fines for overdue books
    requests.forEach(request => {
      if (request.status === 'borrowed' || request.status === 'overdue') {
        request.calculateFine();
      }
    });

    res.json(requests);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Create new borrow request
router.post('/', auth, async (req, res) => {
  try {
    const { bookId } = req.body;

    // Check if book exists and is available
    const book = await Book.findById(bookId);
    if (!book) {
      return res.status(404).json({ message: 'Book not found' });
    }

    if (book.availableCopies <= 0) {
      return res.status(400).json({ message: 'Book is not available' });
    }

    // Check if user already has pending/approved request for this book
    const existingRequest = await Borrowing.findOne({
      user: req.user.id,
      book: bookId,
      status: { $in: ['pending', 'approved', 'borrowed'] }
    });

    if (existingRequest) {
      return res.status(400).json({ message: 'You already have a request for this book' });
    }

    const borrowRequest = new Borrowing({
      user: req.user.id,
      book: bookId
    });

    await borrowRequest.save();
    await borrowRequest.populate('book', 'title author');

    res.status(201).json(borrowRequest);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Approve borrow request (admin only)
router.put('/:id/approve', auth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const borrowRequest = await Borrowing.findById(req.params.id);
    if (!borrowRequest) {
      return res.status(404).json({ message: 'Borrow request not found' });
    }

    borrowRequest.status = 'approved';
    borrowRequest.approvedDate = new Date();
    await borrowRequest.save();

    res.json(borrowRequest);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Mark as borrowed (admin only)
router.put('/:id/borrow', auth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const borrowRequest = await Borrowing.findById(req.params.id);
    if (!borrowRequest) {
      return res.status(404).json({ message: 'Borrow request not found' });
    }

    // Update book availability
    const book = await Book.findById(borrowRequest.book);
    if (book.availableCopies <= 0) {
      return res.status(400).json({ message: 'Book is not available' });
    }

    book.availableCopies -= 1;
    await book.save();

    borrowRequest.status = 'borrowed';
    borrowRequest.borrowDate = new Date();
    borrowRequest.dueDate = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000); // 14 days
    await borrowRequest.save();

    res.json(borrowRequest);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Mark as returned (admin only)
router.put('/:id/return', auth, async (req, res) => {
  try {
    if (req.user.role !== 'admin') {
      return res.status(403).json({ message: 'Access denied' });
    }

    const borrowRequest = await Borrowing.findById(req.params.id);
    if (!borrowRequest) {
      return res.status(404).json({ message: 'Borrow request not found' });
    }

    // Calculate fine if overdue
    borrowRequest.calculateFine();

    // Update book availability
    const book = await Book.findById(borrowRequest.book);
    book.availableCopies += 1;
    await book.save();

    borrowRequest.status = 'returned';
    borrowRequest.returnDate = new Date();
    await borrowRequest.save();

    res.json(borrowRequest);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

module.exports = router;
