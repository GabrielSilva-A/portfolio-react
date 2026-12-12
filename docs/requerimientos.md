# Portfolio V2 — Especificación de requerimientos

**Autor:** Alan Gabriel Silva  
**Versión:** 1.0  
**Fecha:** 12/12/2026  
**Estado:** Propuesta inicial  
**Rama de desarrollo:** portfolio-v2

## 1. Introducción

Portfolio V2 surge como una evolución del portfolio personal desarrollado utilizando React, Node.js y Express.

El proyecto tiene una doble finalidad: construir una plataforma profesional de presentación y administración de contenido, y profundizar los conocimientos relacionados con la ingeniería de software, la arquitectura de aplicaciones y la integración de tecnologías.

## 2. Filosofía de desarrollo

> Que no sea la tecnología la que determine qué solución podemos construir, sino el problema el que determine qué tecnologías necesitamos utilizar.

El desarrollo se realizará de manera incremental, analizando los problemas, evaluando alternativas, justificando las decisiones técnicas y verificando el funcionamiento de cada implementación.

## 3. Problemática actual

La aplicación almacena la información profesional en archivos JavaScript estáticos.

Esta implementación presenta las siguientes limitaciones:

- Dependencia del código fuente para actualizar contenido.
- Duplicación de información entre frontend y backend.
- Necesidad de realizar nuevos despliegues para actualizar información.
- Ausencia de una interfaz administrativa.
- Ausencia de persistencia mediante una base de datos.
- Dificultad para gestionar relaciones entre proyectos y tecnologías.
- Limitaciones para incorporar nuevas funcionalidades.

## 4. Objetivo general

Transformar el portfolio actual en una aplicación web dinámica que permita administrar, almacenar y publicar información profesional sin necesidad de modificar el código fuente.

## 5. Objetivos específicos

- Separar el contenido profesional del código de la aplicación.
- Implementar un sistema de persistencia de datos.
- Organizar la aplicación mediante una arquitectura modular.
- Desarrollar una API que permita consultar y administrar información.
- Incorporar mecanismos de autenticación y autorización.
- Construir un panel administrativo.
- Mejorar la presentación de proyectos profesionales.
- Implementar mecanismos de validación y pruebas.
- Documentar las decisiones arquitectónicas.

## 6. Actores del sistema

### 6.1. Visitante

Usuario que accede al portfolio para consultar información profesional.

Puede visualizar contenido publicado, consultar proyectos, conocer las habilidades del profesional y enviar mensajes de contacto.

### 6.2. Administrador

Propietario autorizado del portfolio.

Puede administrar el contenido, gestionar proyectos, modificar información profesional y controlar su publicación.

No se contempla el registro público de usuarios en la primera versión.

## 7. Requerimientos funcionales

### 7.1. Portfolio público

| ID | Requerimiento | Prioridad |
|---|---|---|
| RF-01 | Visualizar el perfil profesional. | Alta |
| RF-02 | Consultar proyectos publicados. | Alta |
| RF-03 | Visualizar el detalle de un proyecto. | Alta |
| RF-04 | Filtrar proyectos por tecnología. | Media |
| RF-05 | Consultar habilidades técnicas. | Alta |
| RF-06 | Consultar experiencia profesional. | Alta |
| RF-07 | Consultar formación académica. | Alta |
| RF-08 | Visualizar certificaciones. | Media |
| RF-09 | Descargar el currículum. | Media |
| RF-10 | Enviar mensajes de contacto. | Alta |

### 7.2. Panel administrativo

| ID | Requerimiento | Prioridad |
|---|---|---|
| RF-11 | Iniciar y cerrar sesión. | Alta |
| RF-12 | Actualizar el perfil profesional. | Alta |
| RF-13 | Crear, consultar, modificar y eliminar proyectos. | Alta |
| RF-14 | Administrar el catálogo de tecnologías. | Alta |
| RF-15 | Relacionar tecnologías con proyectos. | Alta |
| RF-16 | Administrar habilidades técnicas. | Alta |
| RF-17 | Administrar experiencias profesionales. | Alta |
| RF-18 | Administrar formación académica. | Alta |
| RF-19 | Administrar certificaciones. | Media |
| RF-20 | Cargar imágenes y documentos. | Media |
| RF-21 | Guardar proyectos como borradores. | Alta |
| RF-22 | Publicar y ocultar proyectos. | Alta |
| RF-23 | Destacar proyectos. | Media |
| RF-24 | Modificar el orden de presentación. | Media |
| RF-25 | Previsualizar contenido antes de publicarlo. | Media |

## 8. Reglas de negocio

| ID | Regla |
|---|---|
| RN-01 | Solo un administrador autorizado puede modificar contenido. |
| RN-02 | Los visitantes únicamente pueden consultar contenido publicado. |
| RN-03 | Un proyecto puede utilizar múltiples tecnologías. |
| RN-04 | Una tecnología puede estar asociada a múltiples proyectos. |
| RN-05 | No deben existir tecnologías duplicadas en el catálogo. |
| RN-06 | Una tecnología asociada a proyectos no puede eliminarse sin resolver previamente sus relaciones. |
| RN-07 | Los proyectos guardados como borradores no serán visibles públicamente. |
| RN-08 | Los proyectos deben cumplir los campos obligatorios antes de publicarse. |
| RN-09 | El estado de desarrollo de un proyecto es independiente de su estado de publicación. |
| RN-10 | La información administrada debe persistir después de reiniciar la aplicación. |

## 9. Requerimientos no funcionales

| ID | Característica | Requerimiento |
|---|---|---|
| RNF-01 | Seguridad | Proteger las operaciones administrativas y las credenciales. |
| RNF-02 | Mantenibilidad | Separar las responsabilidades de los componentes. |
| RNF-03 | Usabilidad | Facilitar la administración del contenido. |
| RNF-04 | Adaptabilidad | Permitir el acceso desde diferentes tamaños de pantalla. |
| RNF-05 | Rendimiento | Evitar consultas y cargas innecesarias. |
| RNF-06 | Integridad | Evitar datos inconsistentes y relaciones inválidas. |
| RNF-07 | Escalabilidad | Facilitar la incorporación de nuevas funcionalidades. |
| RNF-08 | Testabilidad | Permitir la comprobación aislada de funcionalidades. |
| RNF-09 | Recuperación | Permitir respaldar y recuperar información. |
| RNF-10 | Portabilidad | Reducir la dependencia de proveedores específicos. |

## 10. Alcance del MVP

La primera versión funcional incluirá:

- Perfil profesional dinámico.
- Persistencia de información.
- Administración de proyectos.
- Catálogo de tecnologías.
- Administración de habilidades.
- Administración de experiencia y formación.
- Autenticación y autorización administrativa.
- Gestión de borradores y publicación.
- Consulta pública de proyectos.
- Conservación del formulario de contacto existente.

## 11. Funcionalidades posteriores al MVP

- Galerías multimedia.
- Administración de certificaciones.
- Currículum descargable.
- Filtros avanzados.
- Previsualización de contenido.
- Estadísticas de visitas.
- Internacionalización.
- Optimización SEO avanzada.

Estas funcionalidades serán evaluadas según las necesidades del sistema.

## 12. Criterios de aceptación del MVP

- CA-01: El visitante puede consultar la información profesional almacenada en la base de datos.
- CA-02: El administrador puede autenticarse correctamente.
- CA-03: Un usuario no autorizado no puede ejecutar operaciones administrativas.
- CA-04: El administrador puede crear, modificar y eliminar proyectos.
- CA-05: Un proyecto puede relacionarse con múltiples tecnologías.
- CA-06: Un proyecto no publicado no aparece en las consultas públicas.
- CA-07: Un proyecto publicado puede visualizarse sin realizar un nuevo despliegue.
- CA-08: La información permanece disponible después de reiniciar la aplicación.
- CA-09: Las relaciones entre entidades mantienen su integridad.
- CA-10: El sistema conserva las funcionalidades públicas existentes.

## 13. Metodología de trabajo

Cada implementación seguirá el siguiente proceso:

1. Identificar el problema.
2. Comprender los conceptos involucrados.
3. Evaluar alternativas.
4. Justificar la decisión técnica.
5. Planificar la implementación.
6. Desarrollar la solución.
7. Realizar pruebas.
8. Documentar los resultados y aprendizajes.
9. Registrar los cambios mediante Git.

## 14. Control de versiones del documento

| Versión | Fecha | Descripción |
|---|---|---|
| 1.0 | 12/12/2026 | Definición inicial de requerimientos, reglas de negocio y alcance del MVP. |