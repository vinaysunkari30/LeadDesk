import express from "express";
import Lead from "../databaseConfig.js/schema.js";
import authMiddleware from "../middleware/authMiddleware.js";

const router = express.Router();

// SERVER-SIDE VALIDATION HELPER
const validateLeadInput = ({ name, email, budget, message }) => {
  const errors = {};

  if (!name || name.trim().length < 2) {
    errors.name = "Name must be at least 2 characters.";
  }

  const emailRegex = /^\S+@\S+\.\S+$/;
  if (!email || !emailRegex.test(email)) {
    errors.email = "Please provide a valid email address.";
  }

  const validBudgets = ["under-1k", "1k-5k", "5k-10k", "10k-25k", "25k-plus"];
  if (!budget || !validBudgets.includes(budget)) {
    errors.budget = "Please select a valid budget range.";
  }

  if (!message || message.trim().length < 10) {
    errors.message = "Message must be at least 10 characters.";
  }

  if (message && message.trim().length > 1000) {
    errors.message = "Message cannot exceed 1000 characters.";
  }

  return errors;
};

// PUBLIC: Submit a new lead
router.post("/", async (req, res) => {
  try {
    const { name, email, budget, message } = req.body;

    // Server-side validation
    const errors = validateLeadInput({ name, email, budget, message });
    if (Object.keys(errors).length > 0) {
      return res.status(422).json({
        success: false,
        message: "Validation failed.",
        errors,
      });
    }

    const newLead = new Lead({
      name: name.trim(),
      email: email.toLowerCase().trim(),
      budget,
      message: message.trim(),
    });

    await newLead.save();

    res.status(201).json({
      success: true,
      message: "Lead submitted successfully! We'll be in touch soon.",
      lead: {
        id: newLead._id,
        name: newLead.name,
        email: newLead.email,
        status: newLead.status,
        createdAt: newLead.createdAt,
      },
    });
  } catch (error) {
    // Handle Mongoose duplicate key error
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "A lead with this email already exists.",
        errors: { email: "This email has already been submitted." },
      });
    }

    res.status(500).json({
      success: false,
      message: "Server error. Please try again later.",
      error: error.message,
    });
  }
});

// PROTECTED: Get all leads (with search + status filter)
router.get("/", authMiddleware, async (req, res) => {
  try {
    const { search = "", status = "", page = 1, limit = 50 } = req.query;

    const query = {};

    // Search by name or email
    if (search.trim()) {
      query.$or = [
        { name: { $regex: search.trim(), $options: "i" } },
        { email: { $regex: search.trim(), $options: "i" } },
      ];
    }

    // Filter by status
    if (status && ["New", "Contacted", "Closed"].includes(status)) {
      query.status = status;
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [leads, total] = await Promise.all([
      Lead.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Lead.countDocuments(query),
    ]);

    res.status(200).json({
      success: true,
      total,
      page: parseInt(page),
      leads,
    });
    
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server error.",
      error: error.message,
    });
  }
});

// PROTECTED: Update lead status
router.put("/:id", authMiddleware, async (req, res) => {
  try {
    const { nextStatus } = req.body;
    const validStatuses = ["New", "Contacted", "Closed"];

    if (!nextStatus || !validStatuses.includes(nextStatus)) {
      return res.status(400).json({
        success: false,
        message: "Status must be one of: New, Contacted, Closed.",
      });
    }

    const lead = await Lead.findByIdAndUpdate(
      req.params.id,
      { status: nextStatus },
      { returnDocument: "after", runValidators: true }
    );

    if (!lead) {
      return res.status(404).json({
        success: false,
        message: "Lead not found.",
      });
    }

    res.status(200).json({
      success: true,
      message: "Lead status updated.",
      lead,
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: "Server error.",
      error: error.message,
    });
  }
});

// PROTECTED: Delete a lead
router.delete("/:id", authMiddleware, async (req, res) => {
  try {
    const lead = await Lead.findByIdAndDelete(req.params.id);
    if (!lead) {
      return res.status(404).json({ success: false, message: "Lead not found." });
    }
    res.status(200).json({ success: true, message: "Lead deleted successfully." });
  } catch (error) {
    res.status(500).json({ success: false, message: "Server error.", error: error.message });
  }
});

export default router;
