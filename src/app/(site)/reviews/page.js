import { PageIntro } from '@/components/site/PageIntro';
import { ReviewForm } from '@/components/site/PublicForms';
import { ReviewCard } from '@/components/site/ReviewCard';
import { approvedReviews } from '@/lib/public-data';

export const metadata = { title: 'Reviews' };

export default async function ReviewsPage() {
  const reviews = await approvedReviews();
  const average = reviews.length ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1) : null;
  return (
    <>
      <PageIntro title="Member reviews" text={average ? `${average} out of 5 across ${reviews.length} published reviews.` : 'Be the first to tell others about the gym.'} />
      <section className="section wrap grid items-start gap-14 lg:grid-cols-[1.7fr_1fr]">
        <div className="grid gap-5 sm:grid-cols-2">
          {reviews.map((r) => <ReviewCard key={r._id} review={r} />)}
          {!reviews.length && <p className="border border-line p-10 text-center text-ash sm:col-span-2">No reviews yet.</p>}
        </div>
        <div className="lg:sticky lg:top-28">
          <h2 className="display mb-7 text-3xl">Write a review</h2>
          <ReviewForm />
        </div>
      </section>
    </>
  );
}
