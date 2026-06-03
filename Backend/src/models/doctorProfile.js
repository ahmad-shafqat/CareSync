const mongoose = require("mongoose");

const doctorProfileSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },

    qualification: {
      type: [
        {
          degree: { type: String, required: true },
          college: { type: String, required: true },
          year: { type: Number, required: true },
          country: { type: String, required: true },
          fileName: { type: String },
        },
      ],
      default: [],
    },

    specialization: {
      type: [
        {
          name: { type: String, required: true },
          subSpecialization: { type: [String] },
        },
      ],
      default: [],
    },

    certification: {
      type: [
        {
          name: { type: String, required: true },
          authority: { type: String, required: true },
          year: { type: Number, required: true },
          fileName: { type: String },
        },
      ],
      default: [],
    },

    experiences: {
      type: [
        {
          designation: { type: String, required: true },
          hospital: { type: String, required: true },
          fromYear: { type: Number, required: true },
          toYear: { type: Number },
          present: { type: Boolean, default: false },
        },
      ],
      default: [],
    },

    buffer: {
      type: Number,
      default: 0,
    },

    availability: {
      type: [
        {
          day: { type: String },
          periods: {
            type: [
              {
                startTime: { type: String },
                endTime: { type: String },
              },
            ],
            default: [],
          },
        },
      ],
      default: [],
    },

    status: {
      type: String,
      enum: ["incomplete", "pending", "approved", "rejected"],
      default: "incomplete",
    },

    onboardingStep: {
      type: Number,
      default: 0,
    },

    unavailableDates: {
      type: [String],
      default: [],
    },

    consultationFee: {
      type: Number,
      default: 1,
    },

    ratingAverage: {
      type: Number,
      default: 0,
    },

    reviewCount: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

// Enable virtual properties in JSON/Object conversions
doctorProfileSchema.set("toJSON", { virtuals: true });
doctorProfileSchema.set("toObject", { virtuals: true });

// Dynamic experience virtual property with overlapping date merging
doctorProfileSchema.virtual("experience").get(function () {
  const currentYear = new Date().getFullYear();
  const merged = [];
  const intervals = (this.experiences || [])
    .map(exp => {
      const from = Number(exp.fromYear);
      const to = exp.present ? currentYear : Number(exp.toYear);
      return { from, to };
    })
    .filter(i => !isNaN(i.from) && !isNaN(i.to) && i.to >= i.from);

  if (intervals.length > 0) {
    intervals.sort((a, b) => a.from - b.from);
    let current = intervals[0];
    for (let i = 1; i < intervals.length; i++) {
      let next = intervals[i];
      if (next.from <= current.to) {
        current.to = Math.max(current.to, next.to);
      } else {
        merged.push(current);
        current = next;
      }
    }
    merged.push(current);
  }

  let calculatedExperience = 0;
  merged.forEach(interval => {
    const duration = interval.to - interval.from;
    calculatedExperience += duration === 0 ? 1 : duration;
  });
  return calculatedExperience;
});

module.exports = mongoose.model("DoctorProfile", doctorProfileSchema);
