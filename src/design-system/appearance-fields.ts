import { numberLabel, type Locale, type Translator } from '../i18n';
import { node, paintRange, range } from './dom';
import { glassBlur, glassRefraction, glassTint } from './tokens/glass';

interface AppearanceRange {
  name: string;
  description: string;
  id: string;
  max: number;
  value: number;
  disabled: boolean;
  format: (value: number) => string;
}

function appearanceField({ name, description, id, max, value, disabled, format }: AppearanceRange) {
  const field = node('label', 'field-row');
  const copy = node('span', 'field-copy');
  const help = node('span', 'field-help', description);
  help.id = `lens-${id}-help`;
  copy.append(node('span', 'label', name), help);
  const slider = range(name, max, 1);
  slider.disabled = disabled;
  slider.setAttribute('aria-describedby', help.id);
  const group = node('span', 'appearance-range');
  const amount = node('bdi', 'detail');
  amount.setAttribute('aria-hidden', 'true');
  group.append(slider, amount);
  field.append(copy, group);
  function update(next: number) {
    const label = format(next);
    amount.textContent = label;
    paintRange(slider, next, max, label);
  }
  update(value);
  return { field, slider, update };
}

export function blurField(t: Translator, locale: Locale, value: number, disabled: boolean) {
  return appearanceField({
    name: t('backdropBlur'), description: t('backdropBlurHelp'), id: 'blur',
    max: glassBlur.max, value, disabled,
    format: next => `${numberLabel(locale, next)} ${t('blurUnit')}`,
  });
}

export function tintField(t: Translator, locale: Locale, value: number, disabled: boolean) {
  const percent = new Intl.NumberFormat(locale, { style: 'percent' });
  return appearanceField({
    name: t('glassTint'), description: t('glassTintHelp'), id: 'tint',
    max: glassTint.max, value, disabled,
    format: next => percent.format(next / glassTint.max),
  });
}

export function refractionField(t: Translator, locale: Locale, value: number, disabled: boolean) {
  const percent = new Intl.NumberFormat(locale, { style: 'percent' });
  return appearanceField({
    name: t('glassRefraction'), description: t('glassRefractionHelp'), id: 'refraction',
    max: glassRefraction.max, value, disabled,
    format: next => percent.format(next / glassRefraction.max),
  });
}
