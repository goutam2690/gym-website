import { ApiError, adminRoute, json } from '@/lib/api';
import { effectiveStatus } from '@/lib/membership';
import { can } from '@/lib/permissions';
import { Attendance, Customer, MembershipPurchase, Payment } from '@/models';

export const GET = adminRoute('customers.read', async (_req, { params, admin }) => {
  const customer = await Customer.findById(params.id).lean();
  if (!customer) throw new ApiError(404, 'Customer not found.');
  const finance = can(admin, 'finance.read');
  const [purchases, payments, attendance, visits] = await Promise.all([
    MembershipPurchase.find({ customer: customer._id }).sort({ createdAt: -1 }).limit(100).lean(),
    finance ? Payment.find({ customer: customer._id }).sort({ createdAt: -1 }).limit(100).lean() : null,
    Attendance.find({ customer: customer._id }).sort({ date: -1 }).limit(30).lean(),
    Attendance.countDocuments({ customer: customer._id }),
  ]);
  return json({
    customer,
    purchases: purchases.map((p) => ({ ...p, status: effectiveStatus(p), amount: finance ? p.amount : undefined })),
    payments,
    attendance,
    visits,
  });
});
