import mongoose from "mongoose";

const foodRatingSchema = new mongoose.Schema(
	{
		food: { type: mongoose.Schema.Types.ObjectId, ref: "Food", required: true },
		foodName: { type: String, required: true, trim: true },
		rating: { type: Number, required: true, min: 1, max: 5 },
	},
	{ _id: false },
);

const reviewSchema = new mongoose.Schema(
	{
		order: { type: mongoose.Schema.Types.ObjectId, ref: "Order", required: true, unique: true },
		student: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
		vendor: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
		vendorRating: { type: Number, min: 1, max: 5 },
		foodRatings: { type: [foodRatingSchema], required: true, validate: (ratings) => ratings.length > 0 },
		comment: { type: String, required: true, trim: true, maxlength: 500 },
	},
	{ timestamps: true },
);

reviewSchema.index({ "foodRatings.food": 1 });
reviewSchema.index({ vendor: 1 });

const Review = mongoose.model("Review", reviewSchema);

export default Review;