import clsx from 'clsx';
import { Star } from 'lucide-react';
import { Img } from '@/components/ui/Img';

export const Stars = ({ rating }) => (
  <div className="flex gap-1" role="img" aria-label={`${rating} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((n) => <Star key={n} className={clsx('size-4', n <= rating ? 'fill-ember text-ember' : 'text-line')} aria-hidden />)}
  </div>
);

export function ReviewCard({ review }) {
  return (
    <figure className="flex h-full flex-col border border-line bg-coal p-7">
      <Stars rating={review.rating} />
      <blockquote className="mt-5 mb-7 text-lg leading-relaxed">{review.text}</blockquote>
      <figcaption className="mt-auto flex items-center gap-3">
        {review.image?.url
          ? <Img src={review.image.url} alt="" width={44} height={44} className="size-11 rounded-full object-cover" />
          : <span className="grid size-11 place-items-center rounded-full bg-iron font-semibold" aria-hidden>{review.name[0]}</span>}
        <span className="font-semibold">{review.name}</span>
      </figcaption>
    </figure>
  );
}
