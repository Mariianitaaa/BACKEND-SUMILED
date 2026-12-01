import { supabase } from '../supabase.js';

// Función auxiliar para validar y descontar el stock en la tabla 'producto'
const descontarStockProductos = async (items = []) => {
    const movimientosRealizados = [];

    try {
        for (const item of items) {
            const idProducto = item.idproducto ?? item.id_producto ?? item.id;
            const cantidadComprada = Number(item.cantidad ?? item.quantity ?? 0);

            if (!idProducto || Number.isNaN(cantidadComprada) || cantidadComprada <= 0) {
                throw new Error('Cada producto en la compra debe tener un ID válido y una cantidad mayor a 0.');
            }

            const { data: producto, error: errorConsulta } = await supabase
                .from('producto')
                .select('idproducto, nombre_producto, stock')
                .eq('idproducto', idProducto)
                .single();

            if (errorConsulta || !producto) {
                throw new Error(`No se encontró el producto con ID ${idProducto}.`);
            }

            const stockActual = Number(producto.stock) || 0;
            const nombreProducto = producto.nombre_producto || `ID ${idProducto}`;

            if (stockActual <= 0) {
                throw new Error(`No hay stock disponible de "${nombreProducto}".`);
            }

            if (cantidadComprada > stockActual) {
                throw new Error(
                    `No hay stock suficiente de "${nombreProducto}". Disponible: ${stockActual}, solicitado: ${cantidadComprada}.`
                );
            }

            const nuevoStock = stockActual - cantidadComprada;

            const { error: errorActualizacion } = await supabase
                .from('producto')
                .update({
                    stock: nuevoStock,
                    fecha_modificacion: new Date().toISOString()
                })
                .eq('idproducto', idProducto);

            if (errorActualizacion) {
                throw new Error(
                    `Error al descontar el stock de "${nombreProducto}": ${errorActualizacion.message}`
                );
            }

            movimientosRealizados.push({
                idproducto: idProducto,
                stockAnterior: stockActual
            });
        }

        return movimientosRealizados;
    } catch (error) {
        // Revertir cambios de stock si algún producto de la lista falló
        for (const mov of movimientosRealizados) {
            await supabase
                .from('producto')
                .update({ stock: mov.stockAnterior })
                .eq('idproducto', mov.idproducto);
        }
        throw error;
    }
};

// Función auxiliar para revertir el stock si falla la creación de la venta
const revertirStockProductos = async (movimientos = []) => {
    for (const mov of movimientos) {
        await supabase
            .from('producto')
            .update({ stock: mov.stockAnterior })
            .eq('idproducto', mov.idproducto);
    }
};

// Verificar disponibilidad de stock desde el backend antes de pagar
export const verificarStockCompra = async (req, res) => {
    try {
        const items = Array.isArray(req.body?.items) ? req.body.items : [];

        for (const item of items) {
            const idProducto = item.idproducto ?? item.id_producto ?? item.id;
            const cantidadSolicitada = Number(item.cantidad ?? item.quantity ?? 1);
            const nombreFallback = item.nombre || item.nombre_producto || item.titulo || `ID ${idProducto}`;

            if (!idProducto) {
                return res.status(400).json({
                    disponible: false,
                    error: `El producto "${nombreFallback}" no tiene un idproducto válido en el carrito.`
                });
            }

            const { data: productoDb, error } = await supabase
                .from('producto')
                .select('idproducto, nombre_producto, stock')
                .eq('idproducto', idProducto)
                .maybeSingle();

            if (error) {
                return res.status(400).json({
                    disponible: false,
                    error: `Error consultando "${nombreFallback}" (ID ${idProducto}): ${error.message}`
                });
            }

            if (!productoDb) {
                return res.status(400).json({
                    disponible: false,
                    error: `No se encontró el producto con ID ${idProducto} ("${nombreFallback}") en la tabla producto.`
                });
            }

            const stockDisponible = Number(productoDb.stock) || 0;
            const nombreReal = productoDb.nombre_producto || nombreFallback;

            if (stockDisponible <= 0) {
                return res.status(400).json({
                    disponible: false,
                    error: `No hay stock disponible de "${nombreReal}".`
                });
            }

            if (cantidadSolicitada > stockDisponible) {
                return res.status(400).json({
                    disponible: false,
                    error: `No hay stock suficiente de "${nombreReal}". Solo quedan ${stockDisponible} unidades disponibles.`
                });
            }
        }

        return res.status(200).json({ disponible: true });
    } catch (error) {
        return res.status(500).json({
            disponible: false,
            error: error.message || 'Error al verificar el stock en el servidor.'
        });
    }
};

// 1. Obtener todas las ventas (GET)
export const getVentas = async (req, res) => {
    try {
        const { data, error } = await supabase
            .from('venta')
            .select('*');

        if (error) throw error;
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// 2. Buscar venta por ID (GET)
export const getVentaById = async (req, res) => {
    try {
        const { id } = req.params;
        const { data, error } = await supabase
            .from('venta')
            .select('*')
            .eq('idventa', id)
            .single();

        if (error) return res.status(404).json({ error: 'Venta no encontrada' });
        res.json(data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// 3. Crear una nueva venta (POST) y descontar stock
export const createVenta = async (req, res) => {
    let movimientosStock = [];

    try {
        const {
            cliente,
            correo,
            telefono,
            direccion,
            total,
            estado,
            fecha_pedido,
            metodo_pago,
            items,
            productos
        } = req.body;

        const listaItems = Array.isArray(items) && items.length > 0
            ? items
            : (Array.isArray(productos) ? productos : []);

        if (listaItems.length > 0) {
            movimientosStock = await descontarStockProductos(listaItems);
        }

        const { data, error } = await supabase
            .from('venta')
            .insert([{
                cliente,
                correo,
                telefono,
                direccion,
                total,
                estado,
                fecha_pedido: fecha_pedido || new Date().toISOString(),
                metodo_pago
            }])
            .select();

        if (error) {
            await revertirStockProductos(movimientosStock);
            throw error;
        }

        res.status(201).json({
            message: 'Venta creada y stock actualizado exitosamente en Supabase',
            data
        });
    } catch (error) {
        res.status(400).json({ error: error.message });
    }
};

// 4. Actualizar una venta (PUT)
export const updateVenta = async (req, res) => {
    try {
        const { id } = req.params;
        const { cliente, correo, telefono, direccion, total, estado, fecha_pedido, metodo_pago } = req.body;

        const { data, error } = await supabase
            .from('venta')
            .update({ cliente, correo, telefono, direccion, total, estado, fecha_pedido, metodo_pago })
            .eq('idventa', id)
            .select();

        if (error) throw error;
        res.json({ message: 'Venta actualizada correctamente', data });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// 5. Eliminar una venta (DELETE)
export const deleteVenta = async (req, res) => {
    try {
        const { id } = req.params;

        const { data, error } = await supabase
            .from('venta')
            .delete()
            .eq('idventa', id)
            .select();

        if (error) throw error;
        res.json({ message: 'Venta eliminada correctamente', data });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};