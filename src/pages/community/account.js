  const accountDomain='@users.bandclick.invalid'
  async function account(create,home,nickname=''){
    const title=create?'Create account':'Sign in'
    const hint=create?'Use 3–24 letters, numbers or underscores for your username. No spaces. Choose a password of at least 8 characters. There’s no email reset.':
      user?.is_anonymous?'Signing in replaces guest access on this device. Create an account first to keep your guest uploads and setlists.':''
    const fields=await sheet(title,title,[
      ['username','Username',24,create?nickname.trim().replace(/\s+/g,'_').replace(/[^A-Za-z0-9_]/g,'').slice(0,24):'',true],['password','Password',128,'',true],
      ...(create?[['confirmPassword','Confirm password',128,'',true]]:[])
    ],hint)
    if(!fields)return
    const name=fields.username.toLowerCase()
    if(!/^[a-z0-9_]{3,24}$/.test(name))return notify('Use 3–24 letters A–Z, numbers or underscores.')
    if(create && fields.password.length<8)return notify('Use at least 8 characters for your password.')
    const credentials={email:name+accountDomain,password:fields.password}
    let result
    if(create){
      // Avoid sending confirmation mail to non-deliverable login identifiers.
      const settings=await fetch(BC_CONFIG.url+'/auth/v1/settings',{
        headers:{apikey:BC_CONFIG.key},cache:'no-store'
      }).then(r=>r.ok?r.json():null)
      if(!settings?.mailer_autoconfirm || settings.disable_signup || !settings.external?.email)
        return notify('Username registration is unavailable. You can still use Community as a guest.')
      if(user?.is_anonymous){
        result=await db.auth.updateUser({email:credentials.email})
        if(!result.error && result.data.user?.email===credentials.email && !result.data.user.is_anonymous){
          result=await db.auth.updateUser({password:credentials.password})
          if(result.error){
            await home()
            return notify('Your username is linked. Use Set password in your profile before signing out.')
          }
        }
      }else result=await db.auth.signUp(credentials)
    }else result=await db.auth.signInWithPassword(credentials)
    if(result.error)return notify(create?'Could not create account. Try another username or a stronger password.':'Sign-in failed. Check your username and password.')
    if(result.data.user?.email!==credentials.email || (!result.data.session && !user?.is_anonymous) || result.data.user?.is_anonymous)
      return notify('Username accounts are not enabled on this server yet.')
    if(create){
      const {error}=await table('profiles').upsert({id:result.data.user.id,name:fields.username},{ignoreDuplicates:true})
      if(error)await notify('Account created. Set your display name in Profile settings.')
    }
    await home()
  }
