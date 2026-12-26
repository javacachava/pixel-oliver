import type { BadgeZone } from '../game/engine/level.ts';
import type { Locale } from '../game/i18n.ts';

/**
 * Las cuatro zonas del nivel y el servicio que explica cada insignia. El texto procede de la oferta publicada en
 * oliverascencio.com (registro corporativo, «usted» hacia el lector) y se mantiene aquí para que la página funcione sin red.
 * `slug` es el parámetro `service` del formulario de contacto del sitio.
 */
export interface ZoneOffer { slug: string; title: string; description: string; delivery: string }

export const ZONE_ORDER: ReadonlyArray<{ id: BadgeZone; slug: string; color: string }> = [
  { id: 'web', slug: 'web', color: '#e0405a' },
  { id: 'soft', slug: 'software', color: '#5aa0f0' },
  { id: 'ai', slug: 'ai-automation', color: '#f07ca6' },
  { id: 'sec', slug: 'support-security', color: '#3ed9a4' },
];

export const OFFERS: Record<Locale, Record<string, ZoneOffer>> = {
  es: {
    web: {
      slug: 'web',
      title: 'Sitios web y páginas comerciales',
      description: 'Sitios institucionales, portafolios y catálogos digitales con diseño adaptable a dispositivos móviles, orientados a facilitar el contacto con clientes.',
      delivery: 'Diseño acordado, sitio implementado y guía básica de uso.',
    },
    software: {
      slug: 'software',
      title: 'Software a medida',
      description: 'Herramientas y aplicaciones para organizar la información y gestionar los procesos del negocio: pedidos, caja, clientes e inventario.',
      delivery: 'Código o acceso pactado, documentación y puesta en marcha.',
    },
    'ai-automation': {
      slug: 'ai-automation',
      title: 'Inteligencia artificial y automatización',
      description: 'Automatización de tareas repetitivas con herramientas de inteligencia artificial: procesamiento de información, flujos de trabajo y generación de contenido.',
      delivery: 'Flujo en funcionamiento, con instrucciones y límites de uso.',
    },
    'support-security': {
      slug: 'support-security',
      title: 'Infraestructura y seguridad básica',
      description: 'Configuración de software, servidores, dominios y accesos, con recomendaciones de seguridad dentro de un alcance autorizado por el cliente.',
      delivery: 'Diagnóstico, configuración acordada y recomendaciones.',
    },
  },
  en: {
    web: {
      slug: 'web',
      title: 'Websites and business pages',
      description: 'Corporate sites, portfolios and digital catalogs with a design that adapts to mobile devices, aimed at making it easier for customers to get in touch.',
      delivery: 'Agreed design, implemented site and a basic usage guide.',
    },
    software: {
      slug: 'software',
      title: 'Custom software',
      description: 'Tools and applications to organize information and manage business processes: orders, cash register, customers and inventory.',
      delivery: 'Code or agreed access, documentation and launch.',
    },
    'ai-automation': {
      slug: 'ai-automation',
      title: 'Artificial intelligence and automation',
      description: 'Automation of repetitive tasks with artificial intelligence tools: information processing, workflows and content generation.',
      delivery: 'Working workflow, with instructions and usage limits.',
    },
    'support-security': {
      slug: 'support-security',
      title: 'Infrastructure and basic security',
      description: 'Configuration of software, servers, domains and access, with security recommendations within a scope authorized by the client.',
      delivery: 'Assessment, agreed configuration and recommendations.',
    },
  },
};
