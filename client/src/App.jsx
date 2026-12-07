import { Route, Routes } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Tracks from './pages/Tracks.jsx';
import Library from './pages/Library.jsx';
import Community from './pages/Community.jsx';
import Post from './pages/Post.jsx';
import Upload from './pages/Upload.jsx';
import Account from './pages/Account.jsx';

export default function App() {
  return (
    <Routes>
      <Route element={<Layout/>}>
        <Route index element={<Tracks/>}/>
        <Route path="library" element={<Library />}/>
        <Route path="community" element={<Community/>}/>
        <Route path="community/:id" element={<Post/>}/>
        <Route path="upload" element={<Upload />}/>
        <Route path="account" element={<Account />}/>
        <Route path="*" element={<><h1>Page not found</h1><p>This page does not exist.</p></>} />
      </Route>
    </Routes>
  );
}
