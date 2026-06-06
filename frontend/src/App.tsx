import { Routes, Route } from 'react-router-dom'
import Layout from '@/components/Layout'
import Home from '@/pages/Home'
import ProductList from '@/pages/ProductList'
import ProductDetail from '@/pages/ProductDetail'
import Cart from '@/pages/Cart'
import Checkout from '@/pages/Checkout'
import OrderList from '@/pages/OrderList'
import OrderDetail from '@/pages/OrderDetail'
import Login from '@/pages/Login'
import Register from '@/pages/Register'
import UserProfile from '@/pages/UserProfile'
import Payment from '@/pages/Payment'
import PaymentReturn from '@/pages/PaymentReturn'
import CustomerService from '@/pages/CustomerService'
import Admin from '@/pages/Admin'
import MyTickets from '@/pages/MyTickets'
import FlashSale from '@/pages/FlashSale'
import Promotions from '@/pages/Promotions'
import NewUser from '@/pages/NewUser'
import Favorites from '@/pages/Favorites'
import BrowsingHistory from '@/pages/BrowsingHistory'
import Logistics from '@/pages/Logistics'

function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Home />} />
        <Route path="/products" element={<ProductList />} />
        <Route path="/products/:id" element={<ProductDetail />} />
        <Route path="/cart" element={<Cart />} />
        <Route path="/checkout" element={<Checkout />} />
        <Route path="/payment/:orderId" element={<Payment />} />
        <Route path="/payment/return" element={<PaymentReturn />} />
        <Route path="/orders" element={<OrderList />} />
        <Route path="/orders/:id" element={<OrderDetail />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/profile" element={<UserProfile />} />
        <Route path="/customer-service" element={<CustomerService />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/tickets" element={<MyTickets />} />
        <Route path="/flash-sale" element={<FlashSale />} />
        <Route path="/promotions" element={<Promotions />} />
        <Route path="/new-user" element={<NewUser />} />
        <Route path="/favorites" element={<Favorites />} />
        <Route path="/browsing-history" element={<BrowsingHistory />} />
        <Route path="/logistics" element={<Logistics />} />
      </Route>
    </Routes>
  )
}

export default App
