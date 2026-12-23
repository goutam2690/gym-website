import mongoose from 'mongoose';
import { adminRoute, json } from '@/lib/api';
import { monthKey } from '@/lib/dates';
import { Attendance, Customer } from '@/models';

/** Monthly sheet: visits per customer and per day. */
export const GET = adminRoute('attendance', async (req) => {
  const query = new URL(req.url).searchParams;
  const month = /^\d{4}-(0[1-9]|1[0-2])$/.test(query.get('month') || '') ? query.get('month') : monthKey();
  const match = { date: { $gte: `${month}-01`, $lte: `${month}-31` } };
  if (mongoose.isValidObjectId(query.get('customer') || '')) match.customer = new mongoose.Types.ObjectId(query.get('customer'));

  const [byCustomer, byDay] = await Promise.all([
    Attendance.aggregate([
      { $match: match },
      { $group: { _id: '$customer', visits: { $sum: 1 }, days: { $push: '$date' } } },
      { $sort: { visits: -1 } },
      { $limit: 200 },
      { $lookup: { from: Customer.collection.name, localField: '_id', foreignField: '_id', as: 'customer' } },
      { $project: { visits: 1, days: 1, name: { $first: '$customer.name' }, phone: { $first: '$customer.phone' } } },
    ]),
    Attendance.aggregate([{ $match: match }, { $group: { _id: '$date', visits: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
  ]);
  return json({ month, byCustomer, byDay });
});
