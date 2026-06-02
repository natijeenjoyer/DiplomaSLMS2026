import { zodResolver } from '@hookform/resolvers/zod';
import axios from 'axios';
import { CheckCircle } from 'lucide-react';
import { useState } from 'react';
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

export function ResetPasswordPage() {
  const { t } = useTranslation('auth');
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [done, setDone] = useState(false);
  const token = searchParams.get('token') ?? '';

  const schema = z
    .object({
      password: z
        .string()
        .min(8, t('validation.passwordWeak'))
        .refine(
          (v) => /[a-zA-Z]/.test(v) && /\d/.test(v),
          t('validation.passwordWeak'),
        ),
      confirmPassword: z.string().min(1, t('validation.confirmPasswordRequired')),
    })
    .refine((d) => d.password === d.confirmPassword, {
      message: t('resetPassword.errors.passwordMismatch'),
      path: ['confirmPassword'],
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
      await api.post('/api/auth/reset-password', { token, newPassword: data.password });
      setDone(true);
      setTimeout(() => navigate('/login'), 3000);
    } catch (err) {
      if (axios.isAxiosError(err) && (err.response?.status === 400 || err.response?.status === 401)) {
        setError('root', { message: t('resetPassword.errors.invalidToken') });
        return;
      }
      toast.error('Something went wrong. Please try again.');
    }
  }

  if (done) {
    return (
      <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-4 py-12">
        <Card className="w-full max-w-md text-center">
          <CardContent className="pt-8 pb-8">
            <div className="flex justify-center mb-4">
              <CheckCircle size={48} className="text-green-500" />
            </div>
            <h2 className="text-xl font-semibold text-fg mb-2">{t('resetPassword.successTitle')}</h2>
            <p className="text-muted-fg text-sm mb-6">{t('resetPassword.successSubtitle')}</p>
            <Button asChild>
              <Link to="/login">{t('resetPassword.backToLogin')}</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-8rem)] flex items-center justify-center px-4 py-12">
      <Card className="w-full max-w-md">
        <CardHeader className="pb-2">
          <CardTitle className="text-2xl">{t('resetPassword.title')}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            {errors.root && (
              <div className="rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 px-4 py-3 text-sm text-red-700 dark:text-red-400">
                {errors.root.message}
              </div>
            )}

            <FormField
              label={t('resetPassword.newPassword')}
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

            <FormField
              label={t('resetPassword.confirmPassword')}
              htmlFor="confirmPassword"
              error={errors.confirmPassword?.message}
            >
              <Input
                id="confirmPassword"
                type="password"
                autoComplete="new-password"
                {...register('confirmPassword')}
              />
            </FormField>

            <Button type="submit" className="w-full" disabled={isSubmitting || !token}>
              {isSubmitting ? '…' : t('resetPassword.submit')}
            </Button>

            <div className="text-center">
              <Link to="/login" className="text-sm text-muted-fg hover:text-fg">
                {t('resetPassword.backToLogin')}
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
