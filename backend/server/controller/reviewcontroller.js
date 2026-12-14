import mongoose from "mongoose";
import Order from "../model/order.js";
import Review from "../model/review.js";

const isRating = (rating) => Number.isInteger(rating) && rating >= 1 && rating <= 5;

const getOrderFoods = (order) => {
	const items = order.items?.length
		? order.items
		: order.food
			? [{ food: order.food, mealName: order.mealName }]
			: [];
	return [...new Map(items
		.filter((item) => item.food && mongoose.isValidObjectId(item.food))
		.map((item) => [item.food.toString(), { food: item.food, foodName: item.mealName || "Food item" }])).values()];
};

export const submitOrderReview = async (req, res) => {
	try {
		const { orderId } = req.params;
		const { vendorRating, foodRatings, comment } = req.body || {};
		if (!mongoose.isValidObjectId(orderId)) {
			return res.status(400).json({ message: "Choose a valid order" });
		}
		if (typeof comment !== "string" || !comment.trim() || comment.trim().length > 500) {
			return res.status(400).json({ message: "Enter a comment of up to 500 characters" });
		}
		if (!Array.isArray(foodRatings)) {
			return res.status(400).json({ message: "Rate every food item in this order" });
		}

		const order = await Order.findOne({ _id: orderId, student: req.user.id })
			.select("vendor food mealName items status")
			.lean();
		if (!order) {
			return res.status(404).json({ message: "Order not found" });
		}
		if (!["collected", "completed"].includes(order.status)) {
			return res.status(409).json({ message: "Feedback is available after your order is collected" });
		}

		const orderFoods = getOrderFoods(order);
		if (!orderFoods.length) {
			return res.status(409).json({ message: "This order has no rateable food items" });
		}
		if (order.vendor && !isRating(vendorRating)) {
			return res.status(400).json({ message: "Choose a vendor rating from 1 to 5" });
		}

		const expectedFoods = new Map(orderFoods.map((item) => [item.food.toString(), item]));
		const submittedFoods = new Set();
		const normalizedFoodRatings = [];
		for (const rating of foodRatings) {
			if (!rating || typeof rating.foodId !== "string" || !mongoose.isValidObjectId(rating.foodId)
				|| !isRating(rating.rating) || submittedFoods.has(rating.foodId)) {
				return res.status(400).json({ message: "Choose a valid rating from 1 to 5 for each food item" });
			}
			const food = expectedFoods.get(rating.foodId);
			if (!food) {
				return res.status(400).json({ message: "You can only rate food items included in this order" });
			}
			submittedFoods.add(rating.foodId);
			normalizedFoodRatings.push({ ...food, rating: rating.rating });
		}
		if (submittedFoods.size !== expectedFoods.size) {
			return res.status(400).json({ message: "Rate every food item in this order" });
		}
		if (await Review.exists({ order: order._id })) {
			return res.status(409).json({ message: "Feedback has already been submitted for this order" });
		}

		const review = await Review.create({
			order: order._id,
			student: req.user.id,
			vendor: order.vendor,
			vendorRating: order.vendor ? vendorRating : undefined,
			foodRatings: normalizedFoodRatings,
			comment: comment.trim(),
		});
		res.status(201).json({ message: "Thanks for your feedback!", review });
	} catch (error) {
		if (error.code === 11000) {
			return res.status(409).json({ message: "Feedback has already been submitted for this order" });
		}
		console.error("Order feedback submission failed:", error);
		res.status(500).json({ message: "Could not submit feedback" });
	}
};

export const getAdminReviews = async (_req, res) => {
	try {
		const reviews = await Review.find()
			.populate("student", "name email")
			.populate("vendor", "name")
			.populate("order", "status orderedAt")
			.sort({ createdAt: -1 })
			.limit(100)
			.lean();
		res.json({ reviews });
	} catch (error) {
		console.error("Admin feedback load failed:", error);
		res.status(500).json({ message: "Could not load feedback" });
	}
};