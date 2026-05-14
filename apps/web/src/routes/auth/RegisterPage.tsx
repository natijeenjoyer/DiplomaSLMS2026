import { zodResolver } from '@hookform/resolvers/zod';
import axios from 'axios';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { z } from 'zod';
import { FormField } from '@/components/ui/form-field';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { api } from '@/lib/api';
import { useAuthStore, type AuthUser } from '@/stores/auth.store';

export function RegisterPage() {
  const { t } = useTranslation('auth');
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setAuth = useAuthStore((s) => s.setAuth);

  const schema = z.object({
    fullName: z.string().min(1, t('validation.fullNameRequired')),
    email: z.string().min(1, t('validation.emailRequired')).email(t('validation.emailInvalid')),
    password: z
      .string()
      .min(8, t('validation.passwordWeak'))
      .refine(
        (v) => /[a-zA-Z]/.test(v) && /\d/.test(v),
        t('validation.passwordWeak'),
      ),
  });
  type FormValues = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  async function onSubmit(data: FormValues) {
    try {
      const { data: { accessToken } } = await api.post<{ accessToken: string }>(
        '/api/auth/register',
        data,
      );
      setAuth({ accessToken });
      const { data: user } = await api.get<AuthUser>('/api/auth/me');
      setAuth({ accessToken, user });
      const redirect = searchParams.get('redirect') ?? '/';
      navigate(decodeURIComponent(redirect), { replace: true });
    } catch (err) {
      if (axios.isAxiosError(err)) {
        if (err.response?.status === 409) {
          setError('email', { message: t('register.errors.emailTaken') });
          return;
        }
      }
      toast.error('Something went wrong. Please try again.');
    }
  }

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md">
        <CardHeader className="pb-2">
          <CardTitle className="text-2xl">{t('register.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <FormField
              label={t('register.fullName')}
              htmlFor="fullName"
              error={errors.fullName?.message}
            >
              <Input
                id="fullName"
                type="text"
                autoComplete="name"
                placeholder={t('register.fullNamePlaceholder')}
                {...register('fullName')}
              />
            </FormField>

            <FormField label={t('register.email')} htmlFor="email" error={errors.email?.message}>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                {...register('email')}
              />
            </FormField>

            <FormField
              label={t('register.password')}
              htmlFor="password"
              error={errors.password?.message}
            >
              <Input
                id="password"
                type="password"
                autoComplete="new-password"
                {...register('password')}
              />
            </FormField>

            <Button type="submit" className="w-full" disabled={isSubmitting}>
              {isSubmitting ? '…' : t('register.submit')}
            </Button>

            <p className="text-center text-sm text-muted-fg">
              {t('register.hasAccount')}{' '}
              <Link to="/login" className="text-primary hover:underline font-medium">
                {t('register.signInLink')}
              </Link>
            </p>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
