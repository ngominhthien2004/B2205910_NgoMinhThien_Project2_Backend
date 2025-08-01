const mongoose = require('mongoose');

const borrowRequestSchema = new mongoose.Schema({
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
        enum: ['pending', 'approved', 'borrowed', 'returned'],
        default: 'pending'
    },
    requestDate: {
        type: Date,
        default: Date.now
    },
    approvedDate: {
        type: Date
    },
    borrowedDate: {
        type: Date
    },
    dueDate: {
        type: Date
    },
    returnedDate: {
        type: Date
    },
    fine: {
        type: Number,
        default: 0
    },
    approvedBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
    }
}, {
    timestamps: true
});

borrowRequestSchema.methods.calculateFine = function () {
    if (this.status === 'returned' && this.returnedDate && this.dueDate) {
        const daysLate = Math.max(0, Math.ceil((this.returnedDate - this.dueDate) / (1000 * 60 * 60 * 24)));
        this.fine = daysLate * (process.env.FINE_PER_DAY || 5000);
    }
    return this.fine;
};

module.exports = mongoose.model('BorrowRequest', borrowRequestSchema);
