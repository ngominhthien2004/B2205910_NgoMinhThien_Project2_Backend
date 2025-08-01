const mongoose = require('mongoose');

const borrowingSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  book: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Book',
    required: true
  },
  status: {
    type: String,
    enum: ['pending', 'approved', 'borrowed', 'returned', 'rejected', 'overdue'],
    default: 'pending'
  },
  requestDate: {
    type: Date,
    default: Date.now
  },
  approvedDate: {
    type: Date
  },
  borrowDate: {
    type: Date
  },
  dueDate: {
    type: Date
  },
  returnDate: {
    type: Date
  },
  fine: {
    type: Number,
    default: 0
  },
  notes: {
    type: String
  }
}, {
  timestamps: true
});

// Calculate fine for overdue books
borrowingSchema.methods.calculateFine = function() {
  if (this.status === 'borrowed' && this.dueDate && new Date() > this.dueDate) {
    const daysOverdue = Math.ceil((new Date() - this.dueDate) / (1000 * 60 * 60 * 24));
    this.fine = daysOverdue * 5000; // 5000 VND per day
    if (daysOverdue > 0) {
      this.status = 'overdue';
    }
  }
  return this.fine;
};

module.exports = mongoose.model('Borrowing', borrowingSchema);
