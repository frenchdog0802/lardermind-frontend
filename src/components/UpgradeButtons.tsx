import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { subscriptionApi } from '../api/subscription';
import { shouldClearOutboundRedirectLoading } from '../utils/outboundRedirectLoading';

interface UpgradeButtonsProps {
  stripeEnabled: boolean;
  className?: string;
}

export function UpgradeButtons({ stripeEnabled, className = '' }: UpgradeButtonsProps) {
  const { t } = useTranslation();
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (shouldClearOutboundRedirectLoading(event)) {
        setLoadingPlan(null);
      }
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
  }, []);

  const startCheckout = async (billingPeriod: 'monthly' | 'yearly') => {
    setLoadingPlan(billingPeriod);
    setError('');
    try {
      const result = await subscriptionApi.createCheckout(billingPeriod);
      if (result.kind === 'portal') {
        window.location.href = result.portalUrl;
        return;
      }
      window.location.href = result.checkoutUrl;
    } catch (err) {
      setError(err instanceof Error ? err.message : t('subscriptionPanel.checkoutError'));
      setLoadingPlan(null);
    }
  };

  if (!stripeEnabled) {
    return (
      <p className={`text-sm text-muted ${className}`}>
        {t('subscriptionPanel.noWeb')}
      </p>
    );
  }

  return (
    <div className={`space-y-3 ${className}`}>
      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="button"
          onClick={() => startCheckout('monthly')}
          disabled={loadingPlan !== null}
          className="btn-primary flex-1 disabled:opacity-60"
        >
          {loadingPlan === 'monthly' ? t('subscriptionPanel.redirecting') : t('subscriptionPanel.monthly')}
        </button>
        <button
          type="button"
          onClick={() => startCheckout('yearly')}
          disabled={loadingPlan !== null}
          className="btn-secondary flex-1 disabled:opacity-60"
        >
          {loadingPlan === 'yearly' ? t('subscriptionPanel.redirecting') : t('subscriptionPanel.yearly')}
        </button>
      </div>
      {error ? <p className="text-sm text-herb">{error}</p> : null}
    </div>
  );
}
