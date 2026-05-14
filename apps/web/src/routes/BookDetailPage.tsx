import { useParams } from 'react-router-dom';

export function BookDetailPage() {
  const { id } = useParams<{ id: string }>();
  return (
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
      <h1 className="text-3xl font-bold text-fg">Book Detail</h1>
      <p className="mt-2 text-muted-fg">Book ID: {id}</p>
    </div>
  );
}
