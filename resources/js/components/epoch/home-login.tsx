/**
 * Sign-in form beside the final call. Props: title (content/home.php final.login_title).
 * Same on every site.
 * Details in the comment of the default export below.
 */
import { Form } from '@inertiajs/react';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { store } from '@/routes/login';
import { request } from '@/routes/password';

/**
 * Sign-in form beside the final call of the home page (same request as /login).
 * Props: title (content/home.php final.login_title). Field labels stay fixed.
 */
export default function HomeLogin({ title }: { title: string }) {
    return (
        <Form
            {...store.form()}
            resetOnSuccess={['password']}
            className="home-login"
            data-test="home-login"
        >
            {({ processing, errors }) => (
                <>
                    <h3 className="fn-login-title">
                        {title}
                    </h3>
                    <div className="mt-5 grid gap-4">
                        <div className="grid gap-2">
                            <Label htmlFor="home-email">Email address</Label>
                            <Input
                                id="home-email"
                                type="email"
                                name="email"
                                required
                                autoComplete="email"
                                placeholder="email@example.com"
                            />
                            <InputError message={errors.email} />
                        </div>
                        <div className="grid gap-2">
                            <div className="flex items-center">
                                <Label htmlFor="home-password">Password</Label>
                                <a
                                    href={request().url}
                                    className="ml-auto text-sm text-dim underline underline-offset-4 hover:text-ink"
                                >
                                    Forgot your password?
                                </a>
                            </div>
                            <PasswordInput
                                id="home-password"
                                name="password"
                                required
                                autoComplete="current-password"
                                placeholder="Password"
                            />
                            <InputError message={errors.password} />
                        </div>
                        <div className="flex items-center gap-3">
                            <Checkbox id="home-remember" name="remember" />
                            <Label htmlFor="home-remember">Remember me</Label>
                        </div>
                        <Button
                            type="submit"
                            size="lg"
                            className="mt-1 w-full"
                            disabled={processing}
                        >
                            {processing && <Spinner />}
                            Log in
                        </Button>
                    </div>
                </>
            )}
        </Form>
    );
}
