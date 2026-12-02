# Uponor Smatrix

Controle su suelo radiante Uponor Smatrix desde Gladys Assistant, **en local**: temperaturas de las habitaciones, humedad, temperaturas objetivo y estado de la calefacción, sin cuenta ni nube.

## Instalación

1. En Gladys, abra **Integraciones** y luego la tienda de integraciones externas.
2. Busque **Uponor Smatrix** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Abra la pestaña **Configuración** e introduzca la **Dirección del controlador**: la dirección IP (o el nombre de host) de su controlador Uponor Smatrix en su red local, sin `http://`. Asígnele una IP fija en su router. Opcionalmente cambie el intervalo de actualización (mínimo 60 segundos). Guarde y use **Probar la conexión**: indica cuántos termostatos se han encontrado.

## Dispositivos

Abra **Descubrimiento**: aparece un dispositivo por termostato (por habitación), con el nombre de la habitación del controlador. Cada uno tiene las funciones **Temperatura**, **Humedad** (si el termostato tiene la sonda), **Temperatura objetivo** (modificable desde Gladys) y **Calefacción** (válvula abierta).

## Escenas y paneles

**Desencadenadores**

- **Calefacción iniciada o detenida**: la válvula de una habitación se abrió o se cerró. Variables: `heating`, `temperature`, `setpoint`.
- **Error de termostato**: un termostato indica un fallo (pila, sonda, radio, válvula...). Variables: `status`, `temperature`.

**Acciones**

- **Ajustar el modo ausente**: activa o desactiva el descenso eco de todas las habitaciones.
- **Ajustar una temperatura objetivo**: ajusta la temperatura objetivo de una habitación.
- **Actualizar los termostatos**: lee el controlador de inmediato.

**Widget**: _Resumen de calefacción_ muestra en directo las temperaturas, el modo, el modo ausente, los termostatos con error y un botón para activar el modo ausente.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-uponor-smatrix/issues).
